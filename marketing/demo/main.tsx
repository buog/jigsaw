import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import { projectPlace } from "@/features/navigation/history";
import "./demo.css";
import { projectId } from "./helper";

const id = await projectId;
// Always starts at the project, wherever the last visit ended.
sessionStorage.clear();
localStorage.setItem("project", JSON.stringify(projectPlace(id)));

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
