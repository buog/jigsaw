import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import { projectPlace } from "@/features/navigation/history";
import "./demo.css";
import { projectId } from "./helper";

const id = await projectId;
// Always starts at the project, wherever the last visit ended.
sessionStorage.clear();
// The window is small here, so the chat has no list beside it.
localStorage.setItem("chat-history-hidden", "yes");
// So the board stays in view above an answer.
localStorage.setItem("chat-size", "half");
// Most visitors only look, so nothing is said about keys.
localStorage.setItem("hints", "null");
localStorage.setItem("project", JSON.stringify(projectPlace(id)));

// The board moves when you scroll on it. On the website that would trap the page, so it only does after a click on it,
// until the pointer leaves.
let inUse = window === window.parent;
addEventListener("pointerdown", () => (inUse = true), true);
document.documentElement.addEventListener("mouseleave", () => (inUse = window === window.parent));
for (const type of ["wheel", "gesturestart", "gesturechange", "gestureend"])
  addEventListener(type, (e) => !inUse && e.stopImmediatePropagation(), true);

createRoot(document.getElementById("root")!).render(
  <>
    <div className="window-buttons" aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
    <App />
  </>,
);
