import { apiOrigin, fetchUpstream, jsonResponse, loadCatalog, rewriteAasaPaths, shareSlugs } from "../_lib/shareLinks.js";

export async function onRequestGet(context) {
  const catalog = await loadCatalog(context);
  const details = [];
  for (const slug of shareSlugs(catalog)) {
    try {
      const res = await fetchUpstream(
        `${apiOrigin(slug)}/.well-known/apple-app-site-association`,
        "application/json",
      );
      if (res.status !== 200) continue;
      const parsed = JSON.parse(new TextDecoder().decode(res.body));
      const rewritten = rewriteAasaPaths(parsed, slug);
      const appDetails = rewritten?.applinks?.details;
      if (Array.isArray(appDetails)) details.push(...appDetails);
    } catch {
      // Skip a backend that is down. The other apps still publish.
    }
  }
  return jsonResponse({ applinks: { apps: [], details } });
}
