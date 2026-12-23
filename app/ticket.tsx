"use client";
import { Greeting } from "./greeting";
import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
  postName,
  pickupURL,
  ticketPattern,
  kinds,
  today,
  inboxURL,
} from "./shared";
import { Mail } from "./art";
import { Receipt } from "./receipt";
type Slip = { seen?: boolean; ticket: string; day: string; kind: number };
const key = "yuanpost.pickups.v1";
function saved(): Slip[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(list)
      ? list.filter(
          (s) =>
            s &&
            typeof s.ticket === "string" &&
            ticketPattern.test(s.ticket) &&
            typeof s.day === "string" &&
            Number.isInteger(s.kind) &&
            kinds[s.kind],
        )
      : [];
  } catch {
    return [];
  }
}
export function remember(s: Slip) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify([s, ...saved().filter((r) => r.ticket !== s.ticket)]),
    );
    notify();
    return true;
  } catch {
    return false;
  }
}
type State = "ready" | "waiting" | "seen" | "offline";
type Statuses = Record<string, State>;
const notify = () => window.dispatchEvent(new Event("yuanpost-change"));
function viewed(ticket: string) {
  try {
    const list = saved();
    if (!list.some((s) => s.ticket === ticket && !s.seen)) return;
    localStorage.setItem(
      key,
      JSON.stringify(
        list.map((s) => (s.ticket === ticket ? { ...s, seen: true } : s)),
      ),
    );
    notify();
  } catch {}
}
export function useInbox() {
  const [status, set] = useState<Statuses>({});
  useEffect(() => {
    let cancelled = false,
      run = 0;
    async function refresh() {
      if (document.hidden) return;
      const n = ++run;
      const slips = saved(),
        result: Statuses = {};
      for (const s of slips) {
        if (cancelled || run !== n) return;
        if (s.seen) {
          result[s.ticket] = "seen";
          continue;
        }
        if (s.day > today()) {
          result[s.ticket] = "waiting";
          continue;
        }
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        try {
          const r = await fetch("/api/reply", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ticket: s.ticket, statusOnly: true }),
            signal: controller.signal,
            cache: "no-store",
          });
          if (!r.ok) throw Error();
          const data = (await r.json()) as { ready: boolean };
          result[s.ticket] = data.ready ? "ready" : "waiting";
        } catch {
          result[s.ticket] = "offline";
        } finally {
          clearTimeout(timer);
        }
      }
      if (!cancelled && run === n) set(result);
    }
    const on = () => {
      void refresh();
    };
    on();
    const timer = setInterval(on, 90000);
    window.addEventListener("storage", on);
    window.addEventListener("yuanpost-change", on);
    window.addEventListener("pageshow", on);
    document.addEventListener("visibilitychange", on);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("storage", on);
      window.removeEventListener("yuanpost-change", on);
      window.removeEventListener("pageshow", on);
      document.removeEventListener("visibilitychange", on);
    };
  }, []);
  return status;
}
export function CommonInbox() {
  const [state, set] = useState("");
  return (
    <div className="common">
      <p className="hint">
        想提醒大家来收信？把统一入口发到朋友圈。每人只会看到自己设备上的取信记录。
      </p>
      <button
        className="tag"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(inboxURL);
            set("已复制统一入口");
          } catch {
            set("manual");
          }
        }}
      >
        <Copy size={15} />
        {state && state !== "manual" ? state : "复制统一查信入口"}
      </button>
      {state === "manual" && (
        <input
          aria-label="统一查信入口"
          readOnly
          value={inboxURL}
          onFocus={(e) => e.target.select()}
        />
      )}
    </div>
  );
}

export function CopyTicket({
  ticket,
  preview = false,
}: {
  ticket: string;
  preview?: boolean;
}) {
  const [copied, set] = useState(false),
    [manual, show] = useState(false);
  const link = pickupURL(ticket);
  return (
    <>
      <button
        className="pixel full"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            set(true);
          } catch {
            show(true);
          }
        }}
      >
        {copied ? <Check size={19} /> : <Copy size={19} />}
        {copied ? "已复制取信链接" : "复制取信链接"}
      </button>
      {manual && (
        <label className="hint">
          请长按复制下面的完整链接
          <input value={link} readOnly onFocus={(e) => e.target.select()} />
        </label>
      )}
      {preview && (
        <a className="back" target="_blank" rel="noreferrer" href={link}>
          打开这封回信
        </a>
      )}
    </>
  );
}
export function Pickup({
  initial,
  status,
}: {
  initial: string;
  status: Statuses;
}) {
  const [ticket, select] = useState(initial),
    [text, write] = useState(""),
    [answer, set] = useState<string | null>(),
    [err, error] = useState(""),
    [seq, refresh] = useState(0),
    [list, update] = useState<Slip[]>([]);
  useEffect(() => {
    update(saved());
  }, [status]);
  useEffect(() => {
    if (ticket && answer === null && status[ticket] === "ready")
      refresh((n) => n + 1);
  }, [ticket, answer, status]);
  useEffect(() => {
    if (!ticket) return;
    let active = true;
    fetch("/api/reply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket }),
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok)
          throw Error(
            r.status === 404
              ? "没有找到这封回信，请检查取信链接。"
              : "邮局暂时连不上，请稍后再试。",
          );
        const data = (await r.json()) as { answer: string | null };
        if (active) {
          set(data.answer);
          if (data.answer) viewed(ticket);
        }
      })
      .catch((e) => {
        if (active) error(e.message);
      });
    return () => {
      active = false;
    };
  }, [ticket, seq]);
  function lookup(v: string) {
    error("");
    set(undefined);
    select(v);
    refresh((n) => n + 1);
  }
  function enter() {
    const code = text
      .trim()
      .replace(/[\s-]/g, "")
      .toLowerCase()
      .match(/(?:^|#reply=)([a-f0-9]{32})(?:[?&].*)?$/)?.[1];
    if (!code) {
      error("请粘贴完整链接或输入两行取信码。");
      return;
    }
    lookup(code);
  }
  function remove(t: string) {
    if (!confirm("从这台设备移除后，需要凭已保存的链接取信。确定移除吗？"))
      return;
    try {
      const next = saved().filter((s) => s.ticket !== t);
      localStorage.setItem(key, JSON.stringify(next));
      update(next);
      notify();
    } catch {
      error("无法更新本机记录。");
    }
  }
  return (
    <>
      <h2 id="heading">{ticket ? postName + "的回信" : "查收回信"}</h2>
      {ticket ? (
        <>
          {!err &&
            (answer === undefined ? (
              <p className="center">正在取信…</p>
            ) : answer === null ? (
              <div className="center">
                <Mail wing />
                <p>还没有回信。</p>
                <p className="hint">
                  回信会自动送到这里，保存凭证后可以随时来查。
                </p>
              </div>
            ) : (
              <Greeting key={ticket} body={answer} />
            ))}
          {!answer && (
            <button className="back" onClick={() => lookup(ticket)}>
              刷新
            </button>
          )}
          {!err && (
            <details className="receiptDetails">
              <summary>保存私人取信凭证</summary>
              <Receipt ticket={ticket} />
              <CopyTicket key={ticket} ticket={ticket} />
            </details>
          )}
          <button
            className="back"
            onClick={() => {
              lookup("");
              write("");
            }}
          >
            查收其他回信
          </button>
        </>
      ) : (
        <>
          {!!list.length && (
            <>
              <p className="hint">本机保存的取信记录，点击信封查看。</p>
              {list.map((s) => (
                <div className="row saved" key={s.ticket}>
                  <button className="entry" onClick={() => lookup(s.ticket)}>
                    <Mail color={kinds[s.kind][2]} />
                    <div>
                      <strong>
                        {kinds[s.kind][0]} · {s.ticket.slice(-5)}
                      </strong>
                      <small
                        className={
                          status[s.ticket] === "ready" ? "arrived" : ""
                        }
                      >
                        {s.day} ·{" "}
                        {s.seen
                          ? "已查看"
                          : status[s.ticket] === "ready"
                            ? "新回信，点击拆开"
                            : s.day > today()
                              ? "待送达"
                              : status[s.ticket] === "waiting"
                                ? "等待回信"
                                : status[s.ticket] === "offline"
                                  ? "点击重试"
                                  : "查询中…"}
                      </small>
                    </div>
                  </button>
                  <button className="tag" onClick={() => remove(s.ticket)}>
                    移除
                  </button>
                </div>
              ))}
            </>
          )}
          <p className="hint">
            {list.length
              ? "换了设备？"
              : "这里还没有取信记录。请用寄信时的微信或浏览器打开。"}
            也可识别凭证二维码，或在下方输入取信码。
          </p>
          <input
            value={text}
            onChange={(e) => write(e.target.value)}
            autoComplete="off"
            aria-label="取信链接"
            placeholder="粘贴取信链接或输入取信码"
          />
          <button
            className="pixel full"
            disabled={!text.trim()}
            onClick={enter}
          >
            取信
          </button>
        </>
      )}
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
    </>
  );
}
