import { NEEDS_APP } from "./needs-app";

/** Stands in for the Mac app around the page, which opens the folder picker and tells how far an update is. */
export const invoke = () => Promise.reject(new Error(NEEDS_APP));
export const listen = () => Promise.resolve(() => {});
