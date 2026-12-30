import { handleAasa, handleAssetLinks, handleShare } from "./functions/_lib/shareLinks.js";

function shareParams(pathname) {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length !== 3 || parts[0] !== "s") return null;
  return { slug: decodeURIComponent(parts[1]), code: decodeURIComponent(parts[2]) };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
    if (request.method !== "GET" && request.method !== "HEAD") {
      return env.ASSETS.fetch(request);
    }
    const context = { request, env, params: {} };
    if (path === "/.well-known/assetlinks.json") return handleAssetLinks(context);
    if (path === "/.well-known/apple-app-site-association") return handleAasa(context);
    const share = shareParams(path);
    if (share) {
      context.params = share;
      return handleShare(context);
    }
    return env.ASSETS.fetch(request);
  },
};
