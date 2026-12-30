import { apiOrigin, fetchUpstream, jsonResponse, loadCatalog, shareSlugs } from "../_lib/shareLinks.js";

export async function onRequestGet(context) {
  const catalog = await loadCatalog(context);
  const statements = [];
  for (const slug of shareSlugs(catalog)) {
    try {
      const res = await fetchUpstream(`${apiOrigin(slug)}/.well-known/assetlinks.json`, "application/json");
      if (res.status !== 200) continue;
      const parsed = JSON.parse(new TextDecoder().decode(res.body));
      const list = Array.isArray(parsed) ? parsed : [];
      for (const item of list) {
        const prints = item?.target?.sha256_cert_fingerprints;
        if (!Array.isArray(prints) || prints.length === 0) continue;
        statements.push(item);
      }
    } catch {
      // Skip a backend that is down. The other apps still publish.
    }
  }
  return jsonResponse(statements);
}
