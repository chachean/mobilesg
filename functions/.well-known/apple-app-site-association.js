import { handleAasa } from "../_lib/shareLinks.js";

export function onRequestGet(context) {
  return handleAasa(context);
}
