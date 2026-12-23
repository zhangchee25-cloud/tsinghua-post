import { getStore } from "@netlify/blobs";
import { handle } from "./mail.mjs";

// Only use the platform's client address. Never trust visitor-supplied headers.
// Edge limits remain the primary control across cold starts and instances.
const failures = new Map();
const windowMs = 60_000;
export function guardOffice(handler, clock = Date.now) {
  return async function guarded(req, context) {
    const ip = context.ip;
    const now = clock();
    if (ip) {
      for (const [key, row] of failures) {
        if (row.until > now) break;
        failures.delete(key);
      }
      const row = failures.get(ip);
      if (row && row.count >= 8) {
        return Response.json(
          { error: "请稍后再试。" },
          {
            status: 429,
            headers: {
              "Cache-Control": "private, no-store",
              "Retry-After": String(
                Math.max(1, Math.ceil((row.until - now) / 1000)),
              ),
            },
          },
        );
      }
    }
    const result = await handler(req, context);
    if (ip && result.status === 403) {
      const row = failures.get(ip);
      if (row) row.count++;
      else {
        if (failures.size >= 2048)
          failures.delete(failures.keys().next().value);
        failures.set(ip, { count: 1, until: clock() + windowMs });
      }
    } else if (ip && result.ok) failures.delete(ip);
    return result;
  };
}

export function endpoint(path) {
  return async (req, context) => {
    if (new URL(req.url).pathname !== path)
      return new Response(null, {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    const production = context.deploy.context === "production";
    const name = production ? "yuanpost" : "preview-" + context.deploy.id;
    const store = getStore({ name, consistency: "strong" });
    return handle(req, { store, password: process.env.OFFICE_PASSWORD });
  };
}
