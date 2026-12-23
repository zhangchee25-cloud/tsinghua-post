declare const __POST_NAME__: string;
export const postName = __POST_NAME__;
export const homeURL = location.origin + "/";
export const kinds = [
  ["感谢", "想对你说声谢谢，因为……", "#ffc550"],
  ["祝福", "到了这一天，希望你……", "#7cbafa"],
  ["约定", "2027 年，我们一起去……", "#65d3a3"],
  ["真心话", "有句话一直想告诉你……", "#ff8584"],
  ["锐评", "如果能改掉你的一个习惯……", "#b297ef"],
  ["随笔", "写点什么都好，见字如面。", "#fff9e4"],
];
export const today = () =>
  new Date(Date.now() + 28800000).toISOString().slice(0, 10);
export const dateText = (d: string) =>
  d.replace(/^(\d+)-(\d+)-(\d+)$/, "$1 年 $2 月 $3 日");
export type Letter = {
  id: string;
  message: string;
  sender: string;
  delivery: string;
  kind: number;
  opened: number;
  answer: string | null;
  sent: number | null;
  ticket: string | null;
  revision: number;
  legacy: number;
};
export const pickupURL = (ticket: string) => homeURL + "#reply=" + ticket;
export const ticketPattern = /^[0-9a-f]{32}$/;
export const inboxURL = homeURL + "#inbox";
