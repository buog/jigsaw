import { invoke } from "@tauri-apps/api/core";

/** Tells the person something through the computer, if they are not looking at the app. */
export function notify(title: string, body: string) {
  if (!document.hasFocus()) void invoke("notify", { title, body }).catch(() => {});
}
