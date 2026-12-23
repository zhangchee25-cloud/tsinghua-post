"use client";
import { useEffect, useState } from "react";
import qr from "qrcode-generator";
import { CalendarDays, Download } from "lucide-react";
import { postName, pickupURL, inboxURL } from "./shared";

export function receiptArt(c: CanvasRenderingContext2D, ticket: string) {
  const q = qr(0, "Q");
  q.addData(pickupURL(ticket));
  q.make();
  const n = q.getModuleCount(),
    unit = Math.floor(568 / (n + 8)),
    side = unit * (n + 8);
  const fill = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  fill("#49305c", 0, 0, 900, 1110);
  fill("#ffde82", 10, 10, 880, 1090);
  fill("#fff8e4", 19, 19, 862, 1072);
  fill("#49305c", 19, 19, 862, 132);
  function line(
    s: string,
    y: number,
    size: number,
    color: string,
    mono = false,
  ) {
    c.fillStyle = color;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font =
      "bold " +
      size +
      "px " +
      (mono
        ? "monospace"
        : '"PingFang SC","Microsoft Yahei","Noto Sans CJK SC","Noto Sans CJK JP",sans-serif');
    c.fillText(s, 450, y, 800);
  }
  line("清华园邮局  ·  取信凭证", 86, 50, "#fff5d4");
  for (const x of [101, 799]) {
    fill("#ffcf55", x - 4, 66, 8, 39);
    fill("#ffcf55", x - 18, 82, 36, 8);
  }
  line("扫码查看" + postName + "给你的回信", 222, 38, "#412844");
  const x = Math.floor((900 - side) / 2),
    y = Math.floor(542 - side / 2);
  fill("#d3a364", x - 4, y - 4, side + 8, side + 8);
  fill("white", x, y, side, side);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      if (q.isDark(i, j))
        fill("#2e2038", x + (j + 4) * unit, y + (i + 4) * unit, unit, unit);
  const groups = ticket.match(/.{4}/g)!;
  line(groups.slice(0, 4).join(" "), 873, 40, "#412844", true);
  line(groups.slice(4).join(" "), 925, 40, "#412844", true);
  line("也可在「查回信」输入上方两行取信码", 990, 31, "#674a57");
  line("仅供本人保存，请勿转发", 1048, 33, "#a33242");
}
export function Receipt({ ticket }: { ticket: string }) {
  const [src, set] = useState("");
  useEffect(() => {
    try {
      const cv = document.createElement("canvas");
      cv.width = 900;
      cv.height = 1110;
      receiptArt(cv.getContext("2d")!, ticket);
      set(cv.toDataURL("image/png"));
      cv.width = 0;
    } catch {
      set("");
    }
  }, [ticket]);
  return src ? (
    <div className="receiptArt">
      <img src={src} alt="私人取信凭证，含二维码与取信码，请勿公开" />
      <a className="back" download="清华园邮局-私人取信凭证.png" href={src}>
        <Download size={16} />
        下载取信凭证
      </a>
    </div>
  ) : (
    <p className="hint">请复制并保存取信链接。</p>
  );
}
export function reminder(day: string) {
  const compact = (date: Date) =>
    date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const start = new Date(Date.parse(day + "T12:00:00Z") + 3 * 86400000);
  const event = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Yuanpost//CN",
    "BEGIN:VEVENT",
    "UID:" + day + "-check@" + location.hostname,
    "DTSTAMP:" + compact(new Date()),
    "DTSTART:" + compact(start),
    "DTEND:" + compact(new Date(+start + 600000)),
    "SUMMARY:回清华园邮局看看有没有回信",
    "URL:" + inboxURL,
    "DESCRIPTION:用寄信时的浏览器或凭证查收回信",
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    "DESCRIPTION:去清华园邮局查回信",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(event);
}
export function CalendarLink({ day }: { day: string }) {
  return (
    <a className="back" href={reminder(day)} download="清华园邮局-取信提醒.ics">
      <CalendarDays size={17} />
      下载日历提醒（送达后第 3 天）
    </a>
  );
}
