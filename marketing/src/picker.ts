import { PROJECTS, projectIn, type Project } from "../demo/projects";

/** Lets people choose which project the demo shows. Each has its own link, to share. */

const demo = document.querySelector<HTMLIFrameElement>("#demo")!;
const picker = document.querySelector<HTMLElement>("#picker")!;
const about = document.querySelector<HTMLElement>("#about")!;
const demoOf = ({ id }: Project) => `/demo/?see=${id}`;

const link = (text: string, href: string) =>
  Object.assign(document.createElement("a"), { textContent: text, href });

function describe({ id, name, from }: Project) {
  const saved = "The drawing and the answers were saved earlier.";
  if (!from) return about.replaceChildren(`This is the real app, showing its own code. ${saved}`);
  about.replaceChildren(
    `This is the real app, showing the code of ${name}. ${saved} Jigsaw is not connected to ${from.maker}. See `,
    link("its code", from.code),
    " and ",
    link(`its license (${from.license})`, `/data/${id}/LICENSE.txt`),
    ".",
  );
}

const buttons = PROJECTS.map((project) => {
  const button = Object.assign(document.createElement("button"), {
    type: "button",
    textContent: project.name,
  });
  button.addEventListener("click", () => {
    if (button.ariaPressed === "true") return;
    history.replaceState(null, "", project === PROJECTS[0] ? "/" : `/?see=${project.id}`);
    // Replaced, so that Back still leaves the page.
    demo.contentWindow!.location.replace(demoOf(project));
    show(project);
  });
  return button;
});

function show(project: Project) {
  buttons.forEach((button, i) => (button.ariaPressed = String(PROJECTS[i] === project)));
  demo.title = project.from ? `Jigsaw, showing the code of ${project.name}` : "Jigsaw, showing its own code";
  describe(project);
}

const first = projectIn(location.search);
if (PROJECTS.length > 1) picker.replaceChildren(...buttons);
if (first !== PROJECTS[0]) {
  // Whoever follows a link to a project came to see that.
  demo.loading = "eager";
  demo.src = demoOf(first);
  demo.scrollIntoView({ block: "center", behavior: "instant" });
}
show(first);
