import { NEEDS_APP } from "./needs-app";

/** Stands in for the Mac app around the page, which opens the folder picker. */
export const invoke = () => Promise.reject(new Error(NEEDS_APP));
