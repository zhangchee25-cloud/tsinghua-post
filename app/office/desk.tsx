"use client";
import { CardPreview } from "../greeting";
import { useState, useEffect } from "react";
import { Mail } from "../art";
import { postName, kinds, dateText, type Letter } from "../shared";
type Data = {
  letters: Letter[];
  locked: { count: number; next: string | null };
};
import { CopyTicket, CommonInbox } from "../ticket";
export default function Desk({ credential }: { credential: string }) {
  const [data, set] = useState<Data>(),
    [tab, select] = useState(0),
    [body, write] = useState(""),
    [selected, open] = useState(""),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [tip, hint] = useState("");
  async function request(payload?: object) {
    error("");
    wait(true);
    hint("");
    try {
      const r = await fetch("/api/office", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Office-Key": credential,
        },
        body: JSON.stringify(payload ?? { op: "inbox" }),
        cache: "no-store",
      });
      const d = (await r.json()) as Data & { error?: string };
      if (!r.ok) throw Error(d.error || "读取失败，请刷新重试。");
      set(d);
      return true;
    } catch (e) {
      error(e instanceof Error ? e.message : "操作失败，请刷新重试。");
      return false;
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void request();
  }, []);
  const letter = data?.letters.find((l) => l.id === selected);
  const dirty = !!letter && !letter.sent && body !== (letter.answer || "");
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function back(i: number) {
    if (dirty && !confirm("有未保存的修改。放弃修改并返回吗？")) return;
    select(i);
    hint("");
    error("");
    open("");
    write("");
    window.scrollTo(0, 0);
  }
  function read(l: Letter) {
    hint("");
    error("");
    open(l.id);
    write(l.answer || "");
    window.scrollTo(0, 0);
    if (!l.opened) void request({ op: "read", id: l.id });
  }
  async function save(op: "draft" | "send") {
    if (!letter || busy || letter.sent) return;
    if (
      op === "send" &&
      !confirm(
        "确认寄出这封回信？寄出后无法修改，持有这封信取信链接的人可以阅读。",
      )
    )
      return;
    if (await request({ op, id: letter.id, revision: letter.revision, body })) {
      if (!body.trim()) write("");
      hint(
        op === "send"
          ? "回信已寄出。"
          : body.trim()
            ? "草稿已保存，仅你可见。"
            : "草稿已清空。",
      );
    }
  }
  const visible = data?.letters.filter((l) => !tab || l.answer);
  return (
    <>
      <h2>{postName}的邮局</h2>
      <div className="tabs">
        {["收信箱", "我的回信"].map((t, i) => (
          <button
            key={t}
            disabled={busy}
            aria-pressed={tab === i}
            onClick={() => back(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {!data ? (
        <button onClick={() => request()} disabled={busy}>
          {busy ? "读取中…" : "重新加载"}
        </button>
      ) : letter ? (
        <>
          <button className="tag" disabled={busy} onClick={() => back(tab)}>
            返回{tab ? "我的回信" : "收信箱"}
          </button>
          <h3>
            {letter.sender || "匿名朋友"} · {kinds[letter.kind][0]}
          </h3>
          <div className="hint">{dateText(letter.delivery)} 送达</div>
          <p className="readbody">{letter.message}</p>
          {letter.sent ? (
            <>
              <section className="reply">
                <strong>我的回信 · 已寄出</strong>
                <p>{letter.answer}</p>
              </section>
              <CardPreview key={letter.id} body={letter.answer || ""} />
              <p className="hint">
                {letter.legacy
                  ? "这封信寄于旧版邮局，寄信人没有收到取信链接。你可以自己打开查看，或私下把链接发给原寄信人。"
                  : "回信已自动放入对方的取信箱，无需联系寄信人。"}{" "}
                持有链接的人都能看到这封回信，请勿公开。
              </p>
              {letter.ticket && <CopyTicket ticket={letter.ticket} preview />}
            </>
          ) : (
            <>
              <h3>给这封信写回信</h3>
              <p className="hint">
                {letter.legacy
                  ? "这封旧信寄出时没有取信链接。你回复后可以复制专属链接。"
                  : "寄出后，对方回到邮局即可查收，匿名也能收到。"}
              </p>
              <textarea
                placeholder="写下你想对这位朋友说的话…"
                aria-label="给这封信的回信"
                value={body}
                maxLength={1200}
                disabled={busy}
                onChange={(e) => {
                  hint("");
                  write(e.target.value);
                }}
              />
              <div className="count">{body.length} / 1200</div>
              <CardPreview key={letter.id} body={body} />
              <div className="row signature">
                <button
                  className="tag"
                  disabled={busy || !dirty}
                  onClick={() => save("draft")}
                >
                  {!body.trim() && letter.answer ? "清空草稿" : "保存草稿"}
                </button>
                <button
                  className="pixel"
                  disabled={busy || !body.trim()}
                  onClick={() => save("send")}
                >
                  寄出回信
                </button>
              </div>
            </>
          )}
          <p role="status">{tip}</p>
        </>
      ) : (
        <>
          <div className="row">
            <strong>
              {tab
                ? "草稿 " +
                  data.letters.filter((l) => l.answer && !l.sent).length +
                  " 封 · 已寄出 " +
                  data.letters.filter((l) => l.sent).length +
                  " 封"
                : "已送达 " +
                  data.letters.length +
                  " 封 · 待送达 " +
                  data.locked.count +
                  " 封"}
            </strong>
            <button className="tag" disabled={busy} onClick={() => request()}>
              刷新
            </button>
          </div>
          <p className="hint">
            {tab
              ? "点开卡片可以对照原信查看回信。"
              : (data.locked.next
                  ? "下一封将在 " + dateText(data.locked.next) + " 解锁。"
                  : "") + "点开一封来信，在正文下方给对方写回信。"}
          </p>
          {tab === 1 && <CommonInbox />}
          {!visible?.length && (
            <p className="blank">
              {tab
                ? "还没有回信。请先在收信箱里选一封信。"
                : "还没有到达的信。"}
            </p>
          )}
          {visible?.map((l) => (
            <button
              className="entry"
              key={l.id}
              disabled={busy}
              onClick={() => read(l)}
            >
              <Mail color={kinds[l.kind][2]} />
              <div>
                <small className={l.opened ? "" : "unread"}>
                  {l.delivery} ·{" "}
                  {l.sent
                    ? "已回信"
                    : l.answer
                      ? "草稿"
                      : l.opened
                        ? "已读"
                        : "未读"}
                </small>
                <strong>
                  {l.sender || "匿名朋友"} · {kinds[l.kind][0]}
                </strong>
                {tab || l.opened ? (
                  <span>{tab ? l.answer : l.message}</span>
                ) : null}
              </div>
            </button>
          ))}
        </>
      )}
      {err && (
        <p role="alert" className="error">
          {err}
        </p>
      )}
    </>
  );
}
