"use client";
import { useState, useEffect, useRef } from "react";
import {
  BookOpen,
  Snowflake,
  X,
  Dices,
  Share2,
  MailOpen,
  CalendarDays,
  Check,
  Copy,
  PenLine,
  Send,
} from "lucide-react";
import { Mail, Snow, Star } from "./art";
import { kinds, today, dateText } from "./shared";
import { Receipt, CalendarLink } from "./receipt";
import { CopyTicket, Pickup, remember, useInbox } from "./ticket";
import { ticketPattern } from "./shared";
import qr from "qrcode-generator";
import { postName, homeURL } from "./shared";
import { makeDraw } from "./questions";
const randomID = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
function ShareCode() {
  const code = qr(0, "Q");
  code.addData(homeURL);
  code.make();
  return (
    <img className="code" src={code.createDataURL(8, 32)} alt="邮局二维码" />
  );
}
export default function Post() {
  const [page, setPage] = useState(""),
    [snow, setSnow] = useState(true),
    [kind, choose] = useState(5),
    [message, write] = useState(""),
    [signed, sign] = useState(false),
    [sender, name] = useState(""),
    [day, date] = useState(""),
    [scheduled, schedule] = useState(false),
    [prompt, setPrompt] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [receipt, setReceipt] = useState({ ticket: "", day: "" }),
    [copied, copy] = useState(false),
    [now, clock] = useState("");
  const status = useInbox();
  const unread = Object.values(status).filter((x) => x === "ready").length;
  const [initial, pickup] = useState(""),
    [keep, save] = useState(true),
    [stored, mark] = useState(false);
  useEffect(() => {
    const check = () => {
      const ticket = location.hash.slice(7).split(/[?&]/)[0];
      if (/^#inbox(?:$|[?&])/.test(location.hash)) {
        pickup("");
        setPage("pickup");
        return;
      }
      if (location.hash.startsWith("#reply=") && ticketPattern.test(ticket)) {
        pickup(ticket);
        setPage("pickup");
        try {
          history.replaceState(null, "", location.pathname + location.search);
        } catch {}
      }
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);
  const draw = useRef(makeDraw());
  const id = useRef(""),
    panel = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    clock(today());
    setSnow(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    const el = panel.current!;
    if (page) {
      if (!el.open) el.showModal();
      el.scrollTop = 0;
      el.focus();
    } else el.close();
    setError("");
    copy(false);
  }, [page]);
  const resume = () => setPage(message ? "write" : "choose");
  const reset = () => {
    setReceipt({ ticket: "", day: "" });
    mark(false);
    write("");
    sign(false);
    name("");
    date("");
    schedule(false);
    choose(5);
    setPrompt("");
    draw.current = makeDraw();
    id.current = "";
  };
  function close() {
    if (busy || page === "flying") return;
    if (page === "sent") reset();
    if (page === "pickup") {
      pickup("");
      if (location.hash.startsWith("#inbox"))
        history.replaceState(null, "", location.pathname + location.search);
    }
    setPage("");
  }
  async function post() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!id.current) id.current = randomID();
      const response = await fetch("/api/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: id.current,
          kind,
          message,
          sender: signed ? sender : "",
          day: scheduled ? day : "",
        }),
      });
      if (!response.headers.get("content-type")?.includes("json"))
        throw Error();
      const data = (await response.json()) as {
        day: string;
        ticket: string;
        error?: string;
      };
      if (!response.ok) {
        setError(data.error || "投递失败，请稍后重试。");
        return;
      }
      if (!ticketPattern.test(data.ticket)) throw Error();
      mark(keep && remember({ kind, day: data.day, ticket: data.ticket }));
      setReceipt(data);
      setPage("flying");
      window.setTimeout(
        () => {
          setPage("sent");
        },
        matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1120,
      );
    } catch {
      setError("还没收到投递确认，信件仍在。请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  }
  const min = now < "2027-01-01" ? "2027-01-01" : now;
  return (
    <main className="home">
      {snow && <Snow />}
      <header>
        <div className="brand">
          <Mail />
          清华园邮局
        </div>
        <nav>
          <button
            className="hud"
            title={snow ? "暂停飘雪" : "开始飘雪"}
            aria-label="飘雪"
            aria-pressed={snow}
            onClick={() => setSnow(!snow)}
          >
            <Snowflake size={21} />
          </button>
          <button className="hud" onClick={() => setPage("guide")}>
            <BookOpen size={19} />
            寄信指南
          </button>
        </nav>
      </header>
      <section className="hero">
        <div className="badge">
          <Star />
          <Mail wing />
          <Star />
        </div>
        <h1>
          <img src="/title.svg" alt="寄往我的 2027" />
        </h1>
        <p>选一个日子，给未来的我写封信吧</p>
        <button className="start pixel" onClick={resume}>
          <svg
            viewBox="0 0 16 16"
            width="26"
            shapeRendering="crispEdges"
            aria-hidden="true"
          >
            <g transform="rotate(45 8 8)">
              <path fill="#47264c" d="M5 0h6v14H9v2H7v-2H5z" />
              <path fill="#ff7065" d="M6 1h4v3H6z" />
              <path fill="#fcfae6" d="M6 4h4v1H6zM6 12h4v1H6zM7 13h2v1H7z" />
              <path fill="#ffd459" d="M6 6h4v6H6z" />
              <path fill="#ec8e3f" d="M8 6h2v6H8z" />
            </g>
          </svg>
          {message ? "继续写信" : "写一封信"}
        </button>
      </section>
      <button
        className="hotspot"
        aria-label="打开红邮筒写信"
        onClick={resume}
      />
      <footer>
        <button onClick={() => setPage("share")}>
          <Share2 size={17} />
          分享邮局
        </button>
        <button
          onClick={() => {
            pickup("");
            setPage("pickup");
          }}
        >
          <MailOpen size={17} />
          查回信
          {unread > 0 && (
            <strong className="unreadBadge" aria-live="polite">
              {unread} 封新回信
            </strong>
          )}
        </button>
      </footer>
      <dialog
        ref={panel}
        className={"paper " + page}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        aria-labelledby="heading"
        onClick={(e) => {
          if (e.target === panel.current) {
            const b = panel.current.getBoundingClientRect();
            if (
              e.clientX < b.left ||
              e.clientX > b.right ||
              e.clientY < b.top ||
              e.clientY > b.bottom
            )
              close();
          }
        }}
      >
        <button
          aria-label="关闭"
          disabled={busy}
          className="close"
          onClick={close}
        >
          <X />
        </button>
        <div className="flight">
          {page === "flying" && (
            <>
              <Mail color={kinds[kind][2]} />
              <span id="heading">正在飞往邮筒</span>
            </>
          )}
        </div>
        {page === "pickup" && (
          <Pickup key={initial} initial={initial} status={status} />
        )}
        {page === "guide" && (
          <>
            <h2 id="heading">寄信指南</h2>
            <p>嗨，我是{postName}。想邀请你在我的 2027 年里，藏一封信。</p>
            <h3>挑个信封，写几句话</h3>
            <p>
              一段回忆、一句锐评，或者约我去做件小事。选好信封会随机出现一个问题。点「换一题」找找灵感，也可以自由写。
            </p>
            <h3>选一天让我拆开</h3>
            <p>
              可以立即送达，也可以选 2027
              年的一天。按北京时间，到了那天我才能在收信箱里看到正文。
            </p>
            <h3>要不要让我猜猜你是谁？</h3>
            <p>
              不用登录，默认匿名，也可以署名。信件不会公开，邮局不把账号信息写进信里。
            </p>
            <h3>回来取信</h3>
            <p>
              匿名信也能收到回信。用同一台设备和浏览器回到邮局，点「查回信」。换设备或清缓存后，请用保存的私人凭证取信。
            </p>
            <button className="pixel full" onClick={resume}>
              去写信
            </button>
          </>
        )}
        {page === "share" && (
          <>
            <h2 id="heading">分享邮局</h2>
            <ShareCode />
            <p>扫码或长按识别，给{postName}寄一封信</p>
            <button
              className="pixel full"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(homeURL);
                  copy(true);
                } catch {
                  setError(homeURL);
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? "已复制链接" : "复制链接"}
            </button>
          </>
        )}
        {page === "choose" && (
          <>
            <h2 id="heading">挑一个信封</h2>
            <p className="center">今天，想给{postName}捎点什么？</p>
            <div className="choices">
              {kinds.map(([label, , c], i) => (
                <button
                  key={label}
                  aria-pressed={kind === i}
                  onClick={() => {
                    if (!prompt || i !== kind || !message)
                      setPrompt(draw.current(label));
                    choose(i);
                    setPage("write");
                  }}
                >
                  <Mail color={c} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <div className="hint center">选好信封，随机抽到一个问题</div>
          </>
        )}
        {page === "write" && (
          <>
            <h2 id="heading">写一封信</h2>
            <div className="row">
              <button className="tag" onClick={() => setPage("choose")}>
                <Mail color={kinds[kind][2]} />
                {kinds[kind][0]} · 换信封
              </button>
              <button
                className="tag"
                onClick={() => setPrompt(draw.current(kinds[kind][0]))}
              >
                <Dices size={18} />
                换一题
              </button>
            </div>
            <div className="prompt" aria-live="polite">
              {prompt}
            </div>
            <label className="letter">
              致{postName}，
              <textarea
                value={message}
                maxLength={1200}
                onChange={(e) => write(e.target.value)}
                placeholder={kinds[kind][1]}
                aria-label="信件正文"
              />
              <span className="count">{message.length} / 1200</span>
            </label>
            <div className="row signature">
              <label>
                <input
                  type="checkbox"
                  checked={!signed}
                  onChange={(e) => sign(!e.target.checked)}
                />
                匿名寄出
              </label>
              {signed && (
                <input
                  aria-label="署名"
                  placeholder="你的署名"
                  maxLength={24}
                  value={sender}
                  onChange={(e) => name(e.target.value)}
                />
              )}
            </div>
            <button
              className="pixel full"
              disabled={!message.trim() || (signed && !sender.trim())}
              onClick={() => setPage("date")}
            >
              <CalendarDays size={20} />
              选择送达时间
            </button>
          </>
        )}
        {page === "date" && (
          <>
            <h2 id="heading">哪天送达？</h2>
            <div className="preview">
              <Mail color={kinds[kind][2]} />
              <div>
                <strong>
                  {signed ? sender : "匿名朋友"} · {kinds[kind][0]}
                </strong>
                <div>{message}</div>
              </div>
            </div>
            <div className="tabs">
              <button
                aria-pressed={!scheduled}
                disabled={busy}
                onClick={() => schedule(false)}
              >
                立即送达
              </button>
              <button
                aria-pressed={scheduled}
                disabled={busy || min > "2027-12-31"}
                onClick={() => {
                  schedule(true);
                  if (!day) date(min);
                }}
              >
                定时送达
              </button>
            </div>
            {scheduled && (
              <input
                className="datefield"
                type="date"
                aria-label="送达日期"
                disabled={busy}
                value={day}
                onChange={(e) => date(e.target.value)}
                min={min}
                max="2027-12-31"
              />
            )}
            <p className="hint">
              {scheduled
                ? "按北京时间，所选日期零点起可以拆信。"
                : "寄出后，" + postName + "就可以在收信箱里拆信了。"}
              寄出后无法修改或撤回。
            </p>
            <label className="row remember">
              <input
                type="checkbox"
                checked={keep}
                disabled={busy}
                onChange={(e) => save(e.target.checked)}
              />
              在这台设备记住取信链接
            </label>
            <p className="hint">共用设备请取消勾选。持有链接的人可读回信。</p>
            <button
              className="pixel full"
              disabled={
                busy || (scheduled && (!day || day < min || day > "2027-12-31"))
              }
              onClick={post}
            >
              <Send size={19} />
              {busy ? "正在投递…" : "确认投递"}
            </button>
            <button
              className="back"
              disabled={busy}
              onClick={() => setPage("write")}
            >
              <PenLine size={17} />
              返回修改
            </button>
          </>
        )}
        {page === "sent" && (
          <>
            <Mail wing />
            <h2 id="heading">投递成功！</h2>
            <p>
              {scheduled
                ? "这封信将在 " + dateText(receipt.day) + " 送达。"
                : "信已送到" + postName + "的收信箱。"}
            </p>
            <section className="privateReceipt">
              <strong>你的私人取信凭证</strong>
              <p className="hint">
                {stored
                  ? "回信会自动放进「查回信」。请用寄信时的微信或浏览器回来查看。"
                  : "本机未保存，请务必留好凭证或取信链接。"}
              </p>
              <Receipt ticket={receipt.ticket} />
              <p className="hint">
                长按保存，换设备也能取信。请勿转发。邮局不会推送微信消息。
              </p>
              <CopyTicket ticket={receipt.ticket} />
              <CalendarLink day={receipt.day} />
            </section>
            <button className="back" onClick={close}>
              回到清华园
            </button>
            <button
              className="back"
              onClick={() => {
                reset();
                setPage("choose");
              }}
            >
              再写一封
            </button>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </dialog>
    </main>
  );
}
