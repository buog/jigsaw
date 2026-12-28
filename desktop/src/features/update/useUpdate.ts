import { createContext, useContext } from "react";

export type Update = {
  /** The newer version that can be installed. */
  version: string | null;
  installing: boolean;
  /** Installs it and opens Jigsaw again. */
  install(): void;
};

export const UpdateContext = createContext<Update>({ version: null, installing: false, install() {} });

export const useUpdate = () => useContext(UpdateContext);
