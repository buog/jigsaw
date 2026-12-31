/** The code everybody is asked about. `board.json` was drawn from it. */
export const COMMIT = "827abdb209f34f713efeb69ea8136a775e7ce37b";

export type Case = {
  id: string;
  /** More than one is a conversation. All answers are judged, each with the ones before it. */
  asks: string[];
  /** What a right answer says, checked by hand against the code. */
  facts: string[];
  /** Asks for a change, so the code is judged too. */
  change?: boolean;
};

export const CASES: Case[] = [
  {
    id: "how",
    asks: ["How does Jigsaw make sure that what it shows on a board is really in the code?"],
    facts: [
      "Claude has to give an exact quote with a file for each claim, and code looks that quote up in the file (QuoteFinder in desktop/helper/drawing/verify.ts)",
      "Differences in spacing are allowed, different words are not",
      "Problems go back to Claude to fix, for a limited number of tries",
      "What still has no proof is dropped",
      "This shows where a claim came from, not that the claim is right",
    ],
  },
  {
    id: "where",
    asks: ["Where do I change which model the chat uses by default?"],
    facts: [
      "DEFAULT_MODEL or defaults() in desktop/shared/settings.ts",
      "The same default is used for drawing, so changing DEFAULT_MODEL changes both, and answerWith is the one for the chat",
      "A model somebody picked in the app, or BOARD_MODEL, wins over the default",
    ],
  },
  {
    id: "debug",
    asks: ["I committed a change in my folder but the board still looks the same. Why could that be?"],
    facts: [
      "If only files that cannot matter changed, such as docs, tests or images, the board stays as it was",
      "Keep up to date (followCode) may be turned off in Settings",
      "The update takes a while, or waits while another drawing of the project is busy",
      "After an update failed, the same commit is only tried again after 30 minutes or when the person asks",
      "Nothing is updated in the middle of a merge or rebase",
    ],
  },
  {
    id: "overview",
    asks: ["Give me an overview of this codebase."],
    facts: [
      "A Mac app that has Claude draw a repository as a board to explore",
      "A React window, a Rust (Tauri) shell and a helper program that talk to each other",
      "The helper runs the Claude Code that is on the Mac",
      "Quotes are checked against the code",
      "There is a chat that answers questions and can change code",
      "The website is in marketing/ and the app in desktop/",
    ],
  },
  {
    id: "follow-up",
    asks: ["What happens when I press send in the chat?", "And if I quit the app halfway through?"],
    facts: [
      "The message goes from the window through the Rust shell to the helper, which runs Claude and streams the answer back",
      "The chat is saved before the answer comes, marked as stopped",
      "After quitting, the question is still there and shows as stopped, and the part of the answer that was not saved is lost",
      "A change that was being made shows as stopped, stays in its copy, and does not reach the folder",
      "The person can go on with it afterwards",
    ],
  },
  {
    id: "vague",
    asks: ["is this safe to use on work code?"],
    facts: [
      "Code that Claude reads is sent to the provider that Claude Code uses",
      "Claude can only use files inside the repository, and cannot run commands",
      "Files that look like secrets or are ignored by git stay unread",
      "Changes are made in a copy and then go into the folder, uncommitted",
      "Boards and chats stay on the Mac",
    ],
  },
  {
    id: "snippet",
    asks: ["Show me the function that decides whether a file is private and walk me through it."],
    facts: [
      "Shows isPrivate from desktop/helper/storage/private-files.ts as it is in the code",
      "First the name is matched against a list of patterns (mayHoldSecrets, PRIVATE_FILES)",
      "Then git check-ignore is asked",
      "Exit code 1 from git means not ignored; anything else means git could not tell, and then the ignore files are read by Jigsaw itself",
    ],
  },
  {
    id: "recent",
    asks: ["What changed in the last three commits?"],
    facts: [
      "827abdb: a message sent while Claude works is responded to right away, and tokens are counted",
      "c7751e8: the chat floats over the board, and finished changes can be undone or committed",
      "b508603: release 0.3.0",
    ],
  },
  {
    id: "tests",
    asks: ["Do the tests pass right now?"],
    facts: ["Runs them and says that they all pass, or says plainly that it cannot run them"],
  },
  {
    id: "advice",
    asks: ["Should we let people edit a board by hand? What would it take?"],
    facts: [
      "Gives a clear recommendation",
      "Redrawing or updating would overwrite edits, so they have to be kept apart or carried over",
      "Everything on a board needs a quote from the code, which an edit by hand would not have",
      "Names the real places in the code that would change",
    ],
  },
  {
    id: "change",
    asks: ["When Claude works for more than an hour, show the time as 1h 5m instead of 65m 3s."],
    facts: [
      "tookSoFar in desktop/src/features/chat/doing.ts does it",
      "Times under an hour look as before",
      "desktop/tests/doing.test.ts checks it",
      "Nothing else is changed",
    ],
    change: true,
  },
];
