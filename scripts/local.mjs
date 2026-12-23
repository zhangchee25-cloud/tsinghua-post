import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { handle } from "../server/mail.mjs";
import { openLocal } from "./local-store.mjs";

const { store, stop } = await openLocal(".local-mail");
const password =
  process.env.OFFICE_PASSWORD || randomBytes(18).toString("base64url");
if (password.trim().length < 20) throw Error("站主口令至少 20 位");
const base = "http://127.0.0.1:4173";
const types = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  svg: "image/svg+xml",
  js: "text/javascript",
  webp: "image/webp",
};
const server = createServer(async (req, res) => {
  try {
    if (req.headers.host !== new URL(base).host) {
      res.writeHead(403).end();
      return;
    }
    const url = new URL(req.url, base);
    if (url.origin !== base) throw Error();
    if (url.pathname.startsWith("/api/") && req.method === "POST") {
      const input = new Request(url, {
        method: "POST",
        body: req,
        duplex: "half",
        headers: req.headers,
      });
      const result = await handle(input, { store, password });
      res
        .writeHead(result.status, Object.fromEntries(result.headers))
        .end(await result.text());
      return;
    }
    const name = ["/", "/office", "/office/"].includes(url.pathname)
      ? "/index.html"
      : url.pathname;
    if (!/^\/[\w-]+\.(css|js|html|webp|svg)$/.test(name)) throw Error();
    const bytes = await readFile("dist" + name);
    res
      .writeHead(200, { "Content-Type": types[name.split(".").pop()] })
      .end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(4173, "127.0.0.1", () => {
  console.log("本地邮局", base, "\n站主入口", base + "/office");
  if (!process.env.OFFICE_PASSWORD)
    console.log("本次本地口令（请勿转发）", password);
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, async () => {
    server.close();
    await stop();
  });
