/** Shared share-link helpers. Files under _lib are not Pages routes. */

const SLUG_RE = /^[a-z0-9]{2,30}$/;
const CODE_RE = /^[A-Za-z0-9]{4,32}$/;

export function validSlug(slug) {
  return typeof slug === "string" && SLUG_RE.test(slug);
}

export function validCode(code) {
  return typeof code === "string" && CODE_RE.test(code);
}

export function apiOrigin(slug) {
  return `https://${slug}-api.mobilesg.org`;
}

export async function loadCatalog(context) {
  const assetUrl = new URL("/more-apps.json", context.request.url);
  const res = await context.env.ASSETS.fetch(assetUrl.toString());
  if (!res.ok) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export function shareSlugs(catalog) {
  const out = [];
  for (const app of catalog?.apps || []) {
    const slug = app?.shareSlug;
    if (validSlug(slug)) out.push(slug);
  }
  return out;
}

export async function fetchUpstream(url, accept) {
  const parsed = new URL(url);
  if (!parsed.hostname.endsWith("-api.mobilesg.org")) {
    throw new Error("upstream host");
  }
  const res = await fetch(url, {
    method: "GET",
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
    headers: { accept },
  });
  const body = await res.arrayBuffer();
  return { status: res.status, contentType: res.headers.get("content-type"), body };
}

export function rewriteSharePath(value, slug) {
  if (typeof value !== "string" || !value.startsWith("/s")) return value;
  if (value === `/s/${slug}` || value.startsWith(`/s/${slug}/`)) return value;
  if (value === "/s" || value === "/s/" || value.startsWith("/s/")) {
    return `/s/${slug}${value.slice(2)}`;
  }
  return value;
}

export function rewriteAasaPaths(node, slug) {
  if (Array.isArray(node)) return node.map((item) => rewriteAasaPaths(item, slug));
  if (node && typeof node === "object") {
    const out = {};
    for (const [key, value] of Object.entries(node)) {
      if (key === "/" || key === "paths") {
        out[key] = Array.isArray(value)
          ? value.map((item) => rewriteSharePath(item, slug))
          : rewriteSharePath(value, slug);
      } else {
        out[key] = rewriteAasaPaths(value, slug);
      }
    }
    return out;
  }
  return node;
}

export function jsonResponse(body) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=3600",
    },
  });
}

export function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

export function openInAppPage() {
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Open in the app</title></head>
<body><p>Open in the app</p></body>
</html>`;
  return new Response(html, {
    status: 502,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function handleShare(context) {
  const slug = context.params.slug;
  const code = context.params.code;
  if (!validSlug(slug) || !validCode(code)) return notFound();

  const upstream = `${apiOrigin(slug)}/s/${code}`;
  if (new URL(upstream).hostname !== `${slug}-api.mobilesg.org`) return notFound();

  try {
    const res = await fetchUpstream(upstream, "text/html");
    const type = res.contentType && res.contentType.includes("text/html")
      ? res.contentType
      : "text/html; charset=utf-8";
    return new Response(res.body, {
      status: res.status,
      headers: { "content-type": type, "cache-control": "no-store" },
    });
  } catch {
    return openInAppPage();
  }
}

export async function handleAssetLinks(context) {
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

export async function handleAasa(context) {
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
