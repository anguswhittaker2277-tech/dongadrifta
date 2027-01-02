// Cloudflare Worker entry. Static files in public/ are served by Cloudflare directly (free and
// unlimited); only /api/* requests run this code.
import { handle } from "./lib/api.mjs";
import { setEnv } from "./lib/store.mjs";

export default {
  async fetch(req, env) {
    setEnv(env);
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) return handle(req);
    return env.ASSETS.fetch(req);
  },
};
