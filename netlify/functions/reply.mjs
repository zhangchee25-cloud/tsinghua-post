import { endpoint } from "../../server/netlify.mjs";

export const config = {
  path: "/api/reply",
  rateLimit: {
    windowSize: 60,
    windowLimit: 120,
    aggregateBy: ["ip", "domain"],
  },
};
export default endpoint("/api/reply");
