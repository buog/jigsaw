const frame = document.querySelector<HTMLElement>(".window")!;
const demo = frame.querySelector("iframe")!;

frame.querySelector("button")!.addEventListener("click", () => {
  frame.classList.add("open");
  demo.focus();
});
// The board zooms when you scroll on it, so leaving it gives scrolling back to the page.
if (matchMedia("(hover: hover)").matches)
  frame.addEventListener("mouseleave", () => frame.classList.remove("open"));
