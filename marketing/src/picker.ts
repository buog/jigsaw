import { siGithub } from "simple-icons";
import icon from "../icon.svg";
import { PROJECTS, projectIn, type Project } from "../demo/projects";

/**
 * Lets people choose which project the demo shows. Each has its own link, to share. The demo is too wide for a phone, so
 * there a recording plays instead.
 */

const demo = document.querySelector<HTMLIFrameElement>("#demo")!;
const recording = document.querySelector<HTMLVideoElement>("#recording")!;
const picker = document.querySelector<HTMLElement>("#picker")!;
const about = document.querySelector<HTMLElement>("#about")!;
/** As in site.css. */
const narrow = matchMedia("(max-width: 900px)");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const demoOf = ({ id }: Project) => `/demo/?see=${id}`;

const link = (text: string, href: string) =>
  Object.assign(document.createElement("a"), { textContent: text, href });

function logo(path?: string) {
  if (!path) return Object.assign(new Image(), { src: icon, alt: "" });
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.ariaHidden = "true";
  svg.append(document.createElementNS(svg.namespaceURI, "path"));
  svg.firstElementChild!.setAttribute("d", path);
  return svg;
}

/** The code of the project on GitHub. */
const repository = link("", "");
repository.className = "repository";

function describe({ id, name, from }: Project) {
  const saved = "The drawing and the answers were saved earlier.";
  repository.hidden = !from;
  if (!from) return about.replaceChildren(`This is the real app, showing its own code. ${saved}`);
  repository.href = from.code;
  repository.replaceChildren(logo(siGithub.path), new URL(from.code).pathname.slice(1));
  about.replaceChildren(
    `This is the real app, showing the code of ${name}. ${saved} Jigsaw is not connected to ${from.maker}. See `,
    link(`its license (${from.license})`, `/data/${id}/LICENSE.txt`),
    ".",
  );
}

let shown = PROJECTS[0];

const buttons = PROJECTS.map((project) => {
  const button = Object.assign(document.createElement("button"), {
    type: "button",
  });
  button.append(logo(project.logo), project.name);
  button.addEventListener("click", () => {
    if (button.ariaPressed === "true") return;
    history.replaceState(null, "", project === PROJECTS[0] ? "/" : `/?see=${project.id}`);
    // Replaced, so that Back still leaves the page. On a phone nobody sees it.
    if (!narrow.matches) demo.contentWindow!.location.replace(demoOf(project));
    show(project);
  });
  return button;
});

function show(project: Project) {
  buttons.forEach((button, i) => (button.ariaPressed = String(PROJECTS[i] === project)));
  demo.title = project.from ? `Jigsaw, showing the code of ${project.name}` : "Jigsaw, showing its own code";
  describe(project);
  shown = project;
  playRecording();
}

/** Only where it is on screen, so that nobody else downloads it. */
function playRecording() {
  if (!narrow.matches) return recording.pause();
  const { id, name } = shown;
  recording.ariaLabel = `A flow playing across the board of ${name}, one step at a time`;
  recording.poster = `/data/${id}/flow.jpg`;
  recording.controls = calm.matches;
  const src = `/data/${id}/flow.mp4`;
  if (!recording.src.endsWith(src)) recording.src = src;
  // A phone that saves power may refuse. Then it plays once it is tapped.
  if (!calm.matches) recording.play().catch(() => {});
}
recording.addEventListener("click", () => {
  if (recording.controls) return;
  if (recording.paused) void recording.play();
  else recording.pause();
});
narrow.addEventListener("change", () => {
  playRecording();
  if (!narrow.matches) demo.contentWindow!.location.replace(demoOf(shown));
});

const first = projectIn(location.search);
if (PROJECTS.length > 1) picker.replaceChildren(...buttons, repository);
if (new URLSearchParams(location.search).has("see")) {
  // Whoever follows a link to a project came to see that.
  if (!narrow.matches) demo.loading = "eager";
  if (first !== PROJECTS[0]) demo.src = demoOf(first);
  (narrow.matches ? recording : demo).scrollIntoView({ block: "center", behavior: "instant" });
}
show(first);
