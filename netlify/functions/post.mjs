import { endpoint } from "../../server/netlify.mjs";

export const config = {
  path: "/api/post",
  rateLimit: {
    windowSize: 60,
    windowLimit: 15,
    aggregateBy: ["ip", "domain"],
  },
};
export default endpoint("/api/post");
