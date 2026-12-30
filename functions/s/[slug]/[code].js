import { apiOrigin, fetchUpstream, notFound, openInAppPage, validCode, validSlug } from "../../../_lib/shareLinks.js";

export async function onRequestGet(context) {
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
