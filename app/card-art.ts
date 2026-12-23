import { postName } from "./shared";
// The image is laid out entirely on the reader's device.
const W = 1200,
  left = 106,
  measure = W - left * 2;
const ink = "#422946",
  cream = "#fff8e5",
  berry = "#b63741";
const digits: Record<string, string[]> = {
  "2": [
    "0111110",
    "1111111",
    "1100011",
    "0000011",
    "0001110",
    "0011100",
    "0110000",
    "1100000",
    "1111111",
    "1111111",
  ],
  "0": [
    "0111110",
    "1111111",
    "1100011",
    "1100011",
    "1100011",
    "1100011",
    "1100011",
    "1100011",
    "1111111",
    "0111110",
  ],
  "7": [
    "1111111",
    "1111111",
    "1100011",
    "0000011",
    "0000110",
    "0000110",
    "0001100",
    "0001100",
    "0001100",
    "0001100",
  ],
};
const heart = [
  "0110110",
  "1111111",
  "1111111",
  "0111110",
  "0011100",
  "0001000",
];
const star = ["00100", "00100", "11111", "00100", "00100"];
const sans =
  '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC","Noto Sans CJK JP",sans-serif';
const serif =
  '"Songti SC","STSong","Noto Serif CJK SC","Noto Serif CJK JP","SimSun",serif';
type Context = CanvasRenderingContext2D;
const graphemes = (line: string) => {
  if (typeof Intl.Segmenter === "function") {
    return Array.from(
      new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(line),
      (v) => v.segment,
    );
  }
  return Array.from(line);
};
function linesFor(c: Context, text: string) {
  const result: string[] = [];
  for (const line of text
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "    ")
    .split("\n")) {
    if (!line) {
      result.push("");
      continue;
    }
    const chars = graphemes(line);
    let start = 0;
    while (start < chars.length) {
      let end = start;
      let chunk = "";
      while (
        end < chars.length &&
        c.measureText(chunk + chars[end]).width <= measure
      ) {
        chunk += chars[end++];
      }
      if (end === start) end++;
      if (end < chars.length) {
        if (
          /[a-zA-Z0-9]/.test(chars[end]) &&
          /[a-zA-Z0-9]/.test(chars[end - 1])
        ) {
          let cut = end;
          while (cut > start && /[a-zA-Z0-9]/.test(chars[cut - 1])) cut--;
          if (cut - start > (end - start) * 0.45) end = cut;
        }
        while (
          end > start + 1 &&
          (/[（《“‘「【〈(]/.test(chars[end - 1]) ||
            /[，。！？、：；）》”’」】〉…,.!?:;)]/.test(chars[end]))
        )
          end--;
      }
      result.push(chars.slice(start, end).join(""));
      start = end;
    }
  }
  return result;
}
export function layout(c: Context, body: string) {
  // Keep intentional paragraph breaks but cap repeated empty lines.
  const text = body
    .trim()
    .replace(/\r\n?/g, "\n")
    .replace(/\n(?:[ \t]*\n){2,}/g, "\n\n");
  const size =
    text.length < 15
      ? 64
      : text.length < 105
        ? 56
        : text.length < 230
          ? 50
          : 46;
  const step = Math.round(size * 1.63);
  c.font = "500 " + size + "px " + sans;
  const lines = linesFor(c, text);
  const limit = Math.floor(1540 / step);
  const count = Math.max(1, Math.ceil(lines.length / limit));
  const per = Math.ceil(lines.length / count);
  const sheets: string[][] = [];
  for (let p = 0; p < lines.length; p += per) {
    const current = lines.slice(p, p + per);
    while (current.length && !current[0].trim()) current.shift();
    while (current.length && !current[current.length - 1].trim()) current.pop();
    if (current.length) sheets.push(current);
  }
  return { size, step, sheets, height: Math.max(1580, 1020 + per * step) };
}
export function paint(
  c: Context,
  scene: CanvasImageSource,
  book: ReturnType<typeof layout>,
  index: number,
) {
  const { size, step, sheets, height: H } = book;
  const lines = sheets[index];
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  function tile(
    rows: string[],
    x: number,
    y: number,
    k: number,
    color: string,
    grow = 0,
  ) {
    rows.forEach((line, j) =>
      Array.from(line).forEach((value, i) => {
        if (value === "1")
          rect(
            x + k * i - grow,
            y + k * j - grow,
            k + grow * 2,
            k + grow * 2,
            color,
          );
      }),
    );
  }
  function type(
    text: string,
    x: number,
    y: number,
    font: string,
    color: string,
    align: CanvasTextAlign = "left",
    maxWidth = 1100,
  ) {
    c.fillStyle = color;
    c.font = font;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(text, x, y, maxWidth);
  }
  rect(0, 0, W, H, cream);
  // Airmail edge, paper inset, winter scene.
  c.save();
  c.beginPath();
  c.rect(12, 12, W - 24, H - 24);
  c.clip();
  for (let i = -H - 80; i < W + 40; i += 64) {
    if (Math.round((i + H + 80) / 64) % 2 === 0) c.fillStyle = "#bf4a4c";
    else c.fillStyle = "#56659d";
    c.beginPath();
    c.moveTo(i, 0);
    c.lineTo(i + 33, 0);
    c.lineTo(i + 33 + H, H);
    c.lineTo(i + H, H);
    c.fill();
  }
  c.restore();
  rect(30, 30, W - 60, H - 60, cream);
  rect(49, 49, W - 98, 626, ink);
  c.imageSmoothingEnabled = true;
  c.drawImage(scene, 52, 52, 1096, 620);
  for (const [i, digit] of [..."2027"].entries()) {
    const x = 419 + i * 96,
      y = 102;
    tile(digits[digit], x, y + 7, 11, ink, 6);
    tile(digits[digit], x, y, 11, ink, 6);
    tile(digits[digit], x, y + 6, 11, "#de8144");
    tile(digits[digit], x, y, 11, "#ffdb70");
    rect(x + (digit === "7" ? 0 : 11), y, 44, 4, "#fff7bd");
  }
  for (const x of [350, 819]) tile(star, x, 138, 6, "#fff8c5");
  for (const [i, a] of Array.from("新年快乐").entries()) {
    type(a, 490 + 73 * i, 273, "900 55px " + sans, ink, "center");
    type(a, 490 + 73 * i, 270, "900 55px " + sans, "#fff9df", "center");
  }
  // Postal divider and lines of the reply.
  rect(left, 747, 390, 2, "#d9a986");
  rect(W - left - 390, 747, 390, 2, "#d9a986");
  tile(heart, 572, 725, 8, berry);
  tile(star, 520, 737, 4, "#cd8d55");
  tile(star, 660, 737, 4, "#cd8d55");
  const multi = sheets.length > 1;
  const top = 807,
    bottom = H - 250;
  const first = Math.round((top + bottom - (lines.length - 1) * step) / 2);
  for (const [i, txt] of lines.entries()) {
    const y = first + i * step;
    const center = !multi && lines.length === 1;
    type(
      txt,
      center ? W / 2 : left,
      y,
      "500 " + size + "px " + sans,
      ink,
      center ? "center" : "left",
      measure,
    );
  }
  const base = H - 149;
  c.save();
  c.translate(163, base - 2);
  c.rotate(-0.14);
  for (const r of [60, 52]) {
    c.strokeStyle = berry;
    c.lineWidth = r === 60 ? 4 : 2;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
  }
  rect(-33, -22, 66, 45, berry);
  rect(-29, -18, 58, 37, cream);
  for (let i = 0; i < 6; i++) {
    rect(-29 + i * 5, -18 + i * 3, 6, 4, berry);
    rect(23 - i * 5, -18 + i * 3, 6, 4, berry);
  }
  tile(heart, -14, -6, 4, berry);
  c.restore();
  type("清华园邮局", 249, base - 18, "bold 34px " + sans, berry);
  type("TSINGHUA  POST", 250, base + 24, "bold 21px monospace", berry);
  if (multi)
    type(
      index + 1 + " / " + sheets.length,
      600,
      base,
      "bold 27px monospace",
      "#8c6861",
      "center",
    );
  if (index === sheets.length - 1) {
    type(
      postName,
      W - left - 68,
      base,
      "bold 52px " + serif,
      ink,
      "right",
      multi ? 305 : 610,
    );
    tile(heart, W - left - 42, base - 15, 6, berry);
  } else {
    type("下页继续", W - left, base, "bold 32px " + sans, ink, "right");
  }
}
