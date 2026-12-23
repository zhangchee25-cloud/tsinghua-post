import { build } from "esbuild";
import { cp, copyFile, rm } from "node:fs/promises";

const name = process.env.POST_NAME?.trim() || "清华园的朋友";
if ([...name].length > 8 || /[\u0000-\u001f]/.test(name))
  throw Error("请把 POST_NAME 设置为 1 到 8 个字的昵称");
if (
  process.env.CONTEXT === "production" &&
  (!process.env.POST_NAME?.trim() ||
    (process.env.OFFICE_PASSWORD?.trim().length || 0) < 20)
)
  throw Error(
    "请设置公开昵称 POST_NAME 和至少 20 位的独立口令 OFFICE_PASSWORD，再重新部署。",
  );
await rm("dist", { recursive: true, force: true });
await cp("public", "dist", { recursive: true });
await copyFile("app/globals.css", "dist/site.css");
// Only the public nickname is compiled into browser code.
await build({
  entryPoints: ["app/main.tsx"],
  outfile: "dist/post.js",
  bundle: true,
  minify: true,
  jsx: "automatic",
  target: "es2018",
  define: { __POST_NAME__: JSON.stringify(name) },
});
