import { handleAssetLinks } from "../_lib/shareLinks.js";

export function onRequestGet(context) {
  return handleAssetLinks(context);
}
