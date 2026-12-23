import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value) => createHash("sha256").update(value).digest();
const keyFor = (ticket) => digest(ticket).toString("hex");
const valid = (value, pattern) =>
  typeof value === "string" && pattern.test(value);
const isTicket = (value) => valid(value, /^[0-9a-f]{32}$/);
const json = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
const fail = (status, error) => json({ error }, status);

async function inbox(store, today) {
  const { blobs } = await store.list();
  const letters = [];
  const locked = { count: 0, next: null };
  for (let i = 0; i < blobs.length; i += 12) {
    const batch = await Promise.all(
      blobs.slice(i, i + 12).map(({ key }) => store.get(key, { type: "json" })),
    );
    for (const letter of batch) {
      if (!letter) continue;
      if (letter.delivery > today) {
        locked.count++;
        if (!locked.next || letter.delivery < locked.next)
          locked.next = letter.delivery;
      } else {
        letters.push({ ...letter, ticket: letter.sent ? letter.ticket : null });
      }
    }
  }
  letters.sort(
    (a, b) => b.delivery.localeCompare(a.delivery) || b.created - a.created,
  );
  return json({ letters, locked });
}

async function post(store, data, today, now) {
  const { id: ticket, sender, message, kind, day } = data;
  if (
    !isTicket(ticket) ||
    !Number.isInteger(kind) ||
    kind < 0 ||
    kind > 5 ||
    data.website ||
    typeof sender !== "string" ||
    sender.length > 24 ||
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 1200
  )
    return fail(400, "请检查信件内容和署名。");
  if (
    day !== "" &&
    (!valid(day, /^2027-\d\d-\d\d$/) ||
      day < today ||
      !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0, 10) !== day)
  )
    return fail(400, "请选择 2027 年尚未过去的日期。");

  // A browser-generated 128-bit receipt doubles as the retry token.
  // Store only its digest in object paths and API identifiers.
  const id = keyFor(ticket);
  const letter = {
    id,
    ticket,
    kind,
    sender: sender.trim(),
    message: message.trim(),
    scheduled: day,
    delivery: day || today,
    created: now,
    revision: 0,
    opened: 0,
    answer: null,
    sent: null,
  };
  const { modified } = await store.setJSON(id, letter, { onlyIfNew: true });
  if (!modified) {
    const old = await store.get(id, { type: "json" });
    if (
      !old ||
      ["message", "sender", "kind", "scheduled"].some(
        (k) => old[k] !== letter[k],
      )
    )
      return fail(409, "这封信可能已经投递。请先查收原来的取信凭证。");
    return json({ ticket, day: old.delivery });
  }
  return json({ ticket, day: letter.delivery });
}

async function office(store, data, today, now) {
  const { id, op, body, revision } = data;
  if (op === "login") return json({ ok: true });
  if (op === "inbox") return inbox(store, today);
  if (!valid(id, /^[a-f0-9]{64}$/) || !["read", "send", "draft"].includes(op))
    return fail(400, "无效操作");
  const entry = await store.getWithMetadata(id, { type: "json" });
  if (!entry || entry.data.delivery > today) return fail(404, "信件未送达。");
  const letter = entry.data;
  const conflict = () =>
    fail(409, "信件已更新，请先复制保留文字，再刷新收信箱。");
  if (op !== "read") {
    if (
      typeof body !== "string" ||
      body.length > 1200 ||
      (op === "send" && !body.trim())
    )
      return fail(400, "请检查回信内容。");
    if (letter.sent || revision !== letter.revision) return conflict();
    letter.answer = body.trim() ? body : null;
    letter.sent = op === "send" ? now : null;
    letter.revision++;
  } else if (letter.opened) return inbox(store, today);
  letter.opened = 1;
  if (
    !entry.etag ||
    !(await store.setJSON(id, letter, { onlyIfMatch: entry.etag })).modified
  )
    return conflict();
  return inbox(store, today);
}

// Enforce the limit on actual bytes, including requests without Content-Length.
async function readBytes(req, limit) {
  if (Number(req.headers.get("content-length")) > limit) return null;
  const reader = req.body?.getReader();
  if (!reader) return "";
  const bytes = new Uint8Array(limit);
  let offset = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value.byteLength > limit - offset) {
        void reader.cancel().catch(() => {});
        return null;
      }
      bytes.set(value, offset);
      offset += value.byteLength;
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(
      bytes.subarray(0, offset),
    );
  } finally {
    reader.releaseLock();
  }
}

export async function handle(req, { store, password, now = Date.now() }) {
  try {
    const url = new URL(req.url);
    if (typeof password !== "string" || password.trim().length < 20)
      return fail(503, "站主尚未配置邮局。");
    if (
      req.method !== "POST" ||
      req.headers.get("origin") !== url.origin ||
      req.headers.get("sec-fetch-site") === "cross-site" ||
      req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
        "application/json"
    )
      return fail(403, "请从本邮局页面操作。");
    if (url.pathname === "/api/office") {
      const supplied = req.headers.get("x-office-key") || "";
      if (
        !timingSafeEqual(digest(encodeURIComponent(password)), digest(supplied))
      )
        return fail(403, "仅限站主。");
    }
    let data;
    try {
      const text = await readBytes(
        req,
        url.pathname === "/api/reply" ? 512 : 12000,
      );
      if (text === null) return fail(413, "内容太长。");
      data = JSON.parse(text);
      if (!data || typeof data !== "object" || Array.isArray(data))
        return fail(400, "无效请求。");
    } catch {
      return fail(400, "无效内容。");
    }
    if (!data || typeof data !== "object") return fail(400, "无效请求。");
    const today = new Date(now + 28800000).toISOString().slice(0, 10);
    if (url.pathname === "/api/office")
      return await office(store, data, today, now);
    if (url.pathname === "/api/post")
      return await post(store, data, today, now);
    if (url.pathname === "/api/reply" && isTicket(data.ticket)) {
      const letter = await store.get(keyFor(data.ticket), { type: "json" });
      if (letter) {
        const ready = !!letter.sent && letter.delivery <= today;
        return json(
          data.statusOnly === true
            ? { ready }
            : { answer: ready ? letter.answer : null },
        );
      }
    }
    return fail(404, "没有找到这封回信。");
  } catch {
    return fail(503, "邮局暂时忙碌，请稍后重试。");
  }
}
