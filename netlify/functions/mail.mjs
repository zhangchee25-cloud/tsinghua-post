import { endpoint, guardOffice } from "../../server/netlify.mjs";

export const config = {
  path: "/api/office",
  rateLimit: {
    windowSize: 60,
    windowLimit: 60,
    aggregateBy: ["ip", "domain"],
  },
};
export default guardOffice(endpoint("/api/office"));
