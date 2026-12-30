import { handleShare } from "../../../_lib/shareLinks.js";

export function onRequestGet(context) {
  return handleShare(context);
}
