import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { errorMessage } from "@shared/errors";
import { Modal } from "@/components/Modal";
import { UpdateContext } from "./useUpdate";

const LOOK_AGAIN_MS = 6 * 60 * 60 * 1000;

/** Looks for a newer Jigsaw when the app opens, and now and then while it stays open. */
export function UpdateProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);
  const [downloaded, setDownloaded] = useState(0);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    // Being offline is no reason to bother anyone.
    const look = () => void invoke<string | null>("new_version").then(setVersion, () => {});
    look();
    const timer = setInterval(look, LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const listening = listen<number>("update-downloaded", ({ payload }) => setDownloaded(payload));
    return () => void listening.then((stop) => stop());
  }, []);

  const update = useMemo(
    () => ({
      version,
      installing,
      downloaded,
      install() {
        setDownloaded(0);
        setInstalling(true);
        invoke("install_update").catch((e) => {
          setProblem(errorMessage(e));
          setInstalling(false);
        });
      },
    }),
    [version, installing, downloaded],
  );
  return (
    <UpdateContext value={update}>
      {children}
      {problem && (
        <Modal title="Could not update Jigsaw" onClose={() => setProblem("")}>
          <p role="alert" className="mt-1 text-muted-foreground select-text [overflow-wrap:anywhere]">
            {problem}
          </p>
          <p className="mt-2 text-muted-foreground select-text">
            You can also download the new version from getjigsaw.vercel.app. Your boards stay.
          </p>
        </Modal>
      )}
    </UpdateContext>
  );
}
