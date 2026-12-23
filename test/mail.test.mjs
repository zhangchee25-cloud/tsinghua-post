import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openLocal } from "../scripts/local-store.mjs";
import { handle } from "../server/mail.mjs";

const origin = "https://example.invalid";
const code = () => randomBytes(16).toString("hex");
const password = code();
const example = () => ({
  id: code(),
  kind: 3,
  message: "来信测试",
  sender: "",
  day: "",
});
async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), "post-"));
  const { store, stop } = await openLocal(dir);
  t.after(async () => {
    await stop();
    await rm(dir, { recursive: true, force: true });
  });
  const call = async (path, data, options = {}) => {
    const headers = {
      "Content-Type": "application/json",
      origin,
      "X-Office-Key": path === "office" ? password : "",
      ...options.headers,
    };
    const res = await handle(
      new Request(origin + "/api/" + path, {
        method: "POST",
        body: JSON.stringify(data),
        headers,
      }),
      { store, password, now: Date.parse("2026-12-31T15:59:59Z"), ...options },
    );
    assert.equal(res.status, options.status ?? 200, await res.clone().text());
    return res.json();
  };
  return call;
}

test("匿名投递、重试、草稿、指定回信和版本冲突", async (t) => {
  const call = await setup(t);
  const a = example(),
    b = { ...example(), message: "另一封" };
  const receipt = await call("post", a);
  assert.deepEqual(await call("post", a), receipt);
  await call("post", { ...a, message: "改写" }, { status: 409 });
  await call("post", b, { now: Date.parse("2026-12-31T15:59:58Z") });
  const inbox = await call("office", { op: "inbox" });
  assert.equal(inbox.letters.length, 2);
  assert.equal(inbox.letters[0].ticket, null);
  const id = inbox.letters[0].id;
  const selected = inbox.letters[0].message;
  assert.equal(selected, "来信测试");
  await call("office", { op: "read", id });
  await call("office", { op: "draft", body: "草稿", id, revision: 0 });
  for (const ticket of [a.id, b.id]) {
    assert.deepEqual(await call("reply", { ticket }), { answer: null });
    assert.deepEqual(await call("reply", { ticket, statusOnly: true }), {
      ready: false,
    });
  }
  const send = { op: "send", body: "已寄出的回信", id, revision: 0 };
  await call("office", send, { status: 409 });
  const sent = await call("office", { ...send, revision: 1 });
  const ticket = sent.letters.find((l) => l.sent).ticket;
  assert.equal(ticket, a.id);
  assert.deepEqual(await call("reply", { ticket }), { answer: send.body });
  assert.deepEqual(await call("reply", { ticket, statusOnly: true }), {
    ready: true,
  });
  assert.deepEqual(await call("reply", { ticket: b.id }), { answer: null });
  await call("office", { ...send, revision: 2 }, { status: 409 });
});

test("按北京时间解锁，未送达不返回正文", async (t) => {
  const call = await setup(t);
  await call("post", { ...example(), day: "2027-01-01" });
  assert.deepEqual(await call("office", { op: "inbox" }), {
    letters: [],
    locked: { count: 1, next: "2027-01-01" },
  });
  const opened = await call(
    "office",
    { op: "inbox" },
    { now: Date.parse("2026-12-31T16:00:00Z") },
  );
  assert.equal(opened.letters.length, 1);
});

test("站主认证、来源、凭证、输入校验及站点隔离", async (t) => {
  const call = await setup(t);
  await call(
    "office",
    { op: "login" },
    { headers: { "X-Office-Key": "" }, status: 403 },
  );
  await call(
    "office",
    { op: "login" },
    { headers: { "X-Office-Key": "wrong" }, status: 403 },
  );
  await call(
    "office",
    { op: "login" },
    { headers: { origin: "https://another.invalid" }, status: 403 },
  );
  await call("office", { op: "login" }, { password: "", status: 503 });
  await call("office", { op: "login" });
  await call(
    "post",
    { ...example(), message: "字".repeat(1201) },
    { status: 400 },
  );
  await call("post", { ...example(), day: "2027-02-30" }, { status: 400 });
  await call("post", { ...example(), kind: 7 }, { status: 400 });
  const { ticket } = await call("post", example());
  const other = await setup(t);
  await other("reply", { ticket }, { status: 404 });
});

test("拒绝异常格式与超限请求，保留合法的长中文来信", async (t) => {
  const call = await setup(t);
  for (const data of [null, true, [], "x"])
    await call("post", data, { status: 400 });
  await call("post", example(), {
    headers: { "Sec-Fetch-Site": "cross-site" },
    status: 403,
  });
  await call("post", example(), {
    headers: { "Content-Type": "text/plain" },
    status: 403,
  });
  await call(
    "post",
    { ...example(), extra: "多".repeat(4100) },
    { status: 413 },
  );
  await call(
    "reply",
    { ticket: code(), extra: "a".repeat(512) },
    { status: 413 },
  );
  assert.equal((await call("office", { op: "inbox" })).letters.length, 0);
  await call("post", { ...example(), message: "信".repeat(1200) });
});

test("站主口令连续失败后只对该来源短暂限流", async () => {
  const { guardOffice } = await import("../server/netlify.mjs");
  let now = 0;
  const check = guardOffice(
    async () => new Response(null, { status: 403 }),
    () => now,
  );
  const source = { ip: "192.0.2.1" };
  for (let i = 0; i < 8; i++)
    assert.equal((await check(null, source)).status, 403);
  const limited = await check(null, source);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "60");
  assert.equal((await check(null, { ip: "192.0.2.2" })).status, 403);
  now += 60000;
  assert.equal((await check(null, source)).status, 403);
});

test("每个函数仅处理自己的路由，私信数据不缓存", async () => {
  for (const [name, path] of [
    ["mail", "office"],
    ["post", "post"],
    ["reply", "reply"],
  ]) {
    const mod = await import("../netlify/functions/" + name + ".mjs");
    assert.equal(mod.config.path, "/api/" + path);
    const r = await mod.default(new Request(origin + "/other"), {});
    assert.equal(r.status, 404);
  }
  const r = await handle(
    new Request(origin + "/api/office", {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: "{}",
    }),
    { password },
  );
  assert.equal(r.status, 403);
  assert.match(r.headers.get("cache-control"), /no-store/);
});
