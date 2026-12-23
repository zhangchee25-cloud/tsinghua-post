import { getStore } from "@netlify/blobs";
import { handle } from "../../server/mail.mjs";

export const config = {
  path: "/api/:action",
  rateLimit: {
    windowSize: 60,
    windowLimit: 100,
    aggregateBy: ["ip", "domain"],
  },
};
export default async function mail(req, context) {
  const production = context.deploy.context === "production";
  const name = production ? "yuanpost" : "preview-" + context.deploy.id;
  const store = getStore({ name, consistency: "strong" });
  return handle(req, { store, password: process.env.OFFICE_PASSWORD });
}
