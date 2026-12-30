import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

// Otherwise a file that is dropped where nothing takes it would open in place of the app.
const keepOut = (e: DragEvent) => e.dataTransfer?.types.includes("Files") && e.preventDefault();
for (const event of ["dragover", "drop"] as const) addEventListener(event, keepOut);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
