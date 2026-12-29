import { createContext, useContext } from "react";

export type Update = {
  /** The newer version that can be installed. */
  version: string | null;
  installing: boolean;
  /** How much of it is downloaded, in percent. */
  downloaded: number;
  /** Installs it and opens Jigsaw again. */
  install(): void;
};

export const UpdateContext = createContext<Update>({
  version: null,
  installing: false,
  downloaded: 0,
  install() {},
});

export const useUpdate = () => useContext(UpdateContext);
