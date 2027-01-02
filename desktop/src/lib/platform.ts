/** The computer someone is at. Other programs there use the same keys. */
export const isMac = (platform = navigator.platform) => /mac|iphone|ipad/i.test(platform);

const ON_MAC = isMac();

/** Whether the key for commands is down: Command on a Mac, and Ctrl elsewhere. */
export const holdsCommand = (e: { metaKey: boolean; ctrlKey: boolean }) => (ON_MAC ? e.metaKey : e.ctrlKey);

/** Keys as they are written on this computer: "⌘F" on a Mac is "Ctrl+F" elsewhere. */
export const keysHere = (keys: string, mac = ON_MAC) =>
  mac
    ? keys
    : keys
        .replace("⌘", "Ctrl+")
        .replace("⌥", "Alt+")
        .replace("↩", "Enter")
        .replace(/(?<=.)\+$/, "");
