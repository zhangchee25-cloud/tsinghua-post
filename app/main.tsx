import { createRoot } from "react-dom/client";
import { useState } from "react";
import Desk from "./office/desk";
import Post from "./post";
import { postName } from "./shared";

function Office() {
  const [key, unlock] = useState(""),
    [error, report] = useState(""),
    [busy, wait] = useState(false);
  return (
    <main className="office">
      <section className="paper">
        <div className="row">
          <a href="/">回到清华园</a>
          {key && <button onClick={() => location.reload()}>锁定邮局</button>}
        </div>
        {key ? (
          <Desk credential={key} />
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const candidate = encodeURIComponent(
                String(new FormData(form).get("secret") || ""),
              );
              wait(true);
              report("");
              try {
                const res = await fetch("/api/office", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "X-Office-Key": candidate,
                  },
                  body: JSON.stringify({ op: "login" }),
                });
                if (res.ok && (await res.json()).ok) {
                  form.reset();
                  unlock(candidate);
                } else
                  report(
                    res.status === 503
                      ? "请先在部署设置中配置站主口令。"
                      : "口令不正确或请求过于频繁。",
                  );
              } catch {
                report("连接失败，请稍后重试。");
              } finally {
                wait(false);
              }
            }}
          >
            <h2>{postName}的邮局</h2>
            <label>
              站主口令
              <input
                name="secret"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <p className="hint">
              只在本页解锁。刷新或关闭页面后需要重新输入口令。
            </p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button disabled={busy} className="pixel full">
              {busy ? "开锁中…" : "打开收信箱"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
createRoot(document.getElementById("app")!).render(
  /^\/office\/?$/.test(location.pathname) ? <Office /> : <Post />,
);
