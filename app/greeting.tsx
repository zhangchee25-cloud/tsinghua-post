"use client";
import { useState, useEffect, useRef } from "react";
import {
  Download,
  Share2,
  Image as Picture,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { layout, paint } from "./card-art";

type Rendered = {
  src: string;
  name: string;
  file?: File;
  href: string;
  count: number;
  body: string;
  page: number;
};
async function renderPage(body: string, page: number): Promise<Rendered> {
  const scene = new Image();
  await new Promise<void>((resolve, reject) => {
    scene.onload = () => resolve();
    scene.onerror = () => reject(new Error("scene"));
    scene.src = "/winter.webp";
  });
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  try {
    canvas.width = 1200;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("canvas");
    const book = layout(ctx, body);
    canvas.height = book.height;
    const count = book.sheets.length;
    paint(ctx, scene, book, page);
    const name =
      "清华园邮局-2027" +
      (count > 1 ? "-" + (page + 1) + "_共" + count + "页" : "") +
      ".png";
    const src = canvas.toDataURL("image/png");
    if (!src.startsWith("data:image/png")) throw Error("png");
    let file: File | undefined;
    let href = src;
    try {
      if (typeof File !== "undefined") {
        const encoded = atob(src.slice(src.indexOf(",") + 1));
        const bytes = new Uint8Array(encoded.length);
        for (let i = 0; i < encoded.length; i++)
          bytes[i] = encoded.charCodeAt(i);
        const item = new File([bytes], name, { type: "image/png" });
        href = URL.createObjectURL(item);
        if (
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [item] })
        )
          file = item;
      }
    } catch {
      /* Saving or pressing the image is still available. */
    }
    return { src, name, file, count, body, page, href };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
function PreviewImage({
  src,
  alt,
  onError,
}: {
  src: string;
  alt: string;
  onError: () => void;
}) {
  const [zoom, setZoom] = useState(false);
  return (
    <div className="cardView">
      <div className="cardScroll" key={String(zoom)}>
        <button
          type="button"
          className={zoom ? "cardScale enlarged" : "cardScale"}
          aria-label={zoom ? "查看整张贺卡" : "放大贺卡"}
          onClick={() => setZoom(!zoom)}
        >
          <img className="print" src={src} alt={alt} onError={onError} />
        </button>
      </div>
      <button
        type="button"
        className="back scaleSwitch"
        onClick={() => setZoom(!zoom)}
      >
        {zoom ? <ZoomOut size={17} /> : <ZoomIn size={17} />}
        {zoom ? "查看整张" : "放大查看"}
      </button>
    </div>
  );
}
export function Greeting({
  body,
  preview = false,
}: {
  body: string;
  preview?: boolean;
}) {
  const [page, change] = useState(0),
    [card, store] = useState<Rendered>(),
    [failed, fail] = useState(false),
    [note, say] = useState(""),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    let url = "";
    fail(false);
    say("");
    const release = () => {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    };
    renderPage(body, page)
      .then((v) => {
        url = v.href;
        if (live) store(v);
        else release();
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
      release();
    };
  }, [body, page, attempt]);
  const ready = card?.body === body && card?.page === page ? card : undefined;
  return (
    <div className="greeting">
      {failed ? (
        <>
          <p className="hint">
            图片生成失败，仍可阅读回信。请重试或换浏览器打开。
          </p>
          <button className="back" onClick={() => retry((n) => n + 1)}>
            重新生成
          </button>
        </>
      ) : !ready ? (
        <p className="center hint" role="status">
          正在排版贺卡…
        </p>
      ) : (
        <>
          {ready.count > 1 && (
            <div className="row pages">
              <button
                className="tag"
                disabled={!page}
                onClick={() => change(page - 1)}
              >
                上一页
              </button>
              <span aria-live="polite">
                第 {page + 1} / {ready.count} 页
              </span>
              <button
                className="tag"
                disabled={page + 1 === ready.count}
                onClick={() => change(page + 1)}
              >
                下一页
              </button>
            </div>
          )}
          {preview ? (
            <PreviewImage
              onError={() => fail(true)}
              key={page}
              src={ready.src}
              alt={"清华园新年贺卡 · 第 " + (page + 1) + " 页"}
            />
          ) : (
            <img
              className="print"
              src={ready.src}
              alt={"清华园新年贺卡 · 第 " + (page + 1) + " 页"}
              onError={() => fail(true)}
            />
          )}
          {!preview && (
            <p className="hint center">
              手机上可长按贺卡，选择「保存图片」。
              {ready.count > 1 && "请逐页保存。"}
            </p>
          )}
          <a
            href={ready.href}
            download={ready.name}
            className="pixel full"
            onClick={() => say("如果没有开始下载，请长按上方贺卡保存。")}
          >
            <Download size={19} />
            {ready.count > 1 ? "下载本页图片" : "下载贺卡图片"}
          </a>
          {ready.file && (
            <button
              className="back"
              onClick={async () => {
                try {
                  await navigator.share({ files: [ready.file!] });
                } catch (e) {
                  if ((e as Error)?.name !== "AbortError")
                    say("请直接长按贺卡或下载图片。");
                }
              }}
            >
              <Share2 size={17} />
              系统分享或存储图片
            </button>
          )}
          {note && (
            <p className="hint center" role="status">
              {note}
            </p>
          )}
        </>
      )}
      {!preview &&
        (failed ? (
          <p className="readbody">{body}</p>
        ) : (
          <details>
            <summary>阅读文字版</summary>
            <p className="readbody">{body}</p>
          </details>
        ))}
    </div>
  );
}
export function CardPreview({ body }: { body: string }) {
  const panel = useRef<HTMLDialogElement>(null);
  const [show, toggle] = useState(false);
  return (
    <div>
      <button
        type="button"
        className="back"
        disabled={!body.trim()}
        aria-haspopup="dialog"
        onClick={() => {
          panel.current?.showModal();
          toggle(true);
        }}
      >
        <Picture size={18} />
        预览贺卡
      </button>
      <dialog
        ref={panel}
        className="paper cardDialog"
        aria-label="贺卡预览"
        onClose={() => toggle(false)}
      >
        <div className="row cardHeader">
          <strong>贺卡预览</strong>
          <button
            type="button"
            className="back"
            onClick={() => panel.current?.close()}
          >
            <X size={18} />
            关闭
          </button>
        </div>
        {show && <Greeting key={body} body={body} preview />}
      </dialog>
    </div>
  );
}
