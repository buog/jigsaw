import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { startAtHome } from "@/features/navigation/useNavigation";
import { errorMessage } from "@shared/errors";

type State = { failed: boolean; reason: string };

/** Shows a way out when something on screen breaks. Without it, React would leave the window empty. */
export class Recovery extends Component<{ children: ReactNode }, State> {
  override state: State = { failed: false, reason: "" };

  static getDerivedStateFromError(error: unknown): State {
    return { failed: true, reason: errorMessage(error) };
  }

  override componentDidCatch(error: unknown, { componentStack }: ErrorInfo) {
    console.error("The window could not be shown.", error, componentStack);
  }

  override render() {
    return this.state.failed ? <Broken reason={this.state.reason} /> : this.props.children;
  }
}

function Broken({ reason }: { reason: string }) {
  return (
    <main className="flex h-full flex-col items-center justify-center text-center">
      {/* The window can still be moved. */}
      <div data-tauri-drag-region className="fixed inset-x-0 top-0 h-11" />
      <div className="w-[380px] max-w-[calc(100%-32px)] space-y-3">
        <h1 className="font-medium">Something went wrong</h1>
        <p role="alert" className="text-muted-foreground">
          Jigsaw could not show this page. Your boards and chats are still saved.
        </p>
        {reason && (
          <p className="text-xs text-muted-foreground select-text [overflow-wrap:anywhere]">{reason}</p>
        )}
        <div className="flex justify-center gap-2">
          <Button size="sm" variant="ghost" onClick={goHome}>
            Go to projects
          </Button>
          <Button size="sm" onClick={() => location.reload()}>
            Reload
          </Button>
        </div>
      </div>
    </main>
  );
}

/** For when the page that broke would only break again. */
function goHome() {
  startAtHome();
  location.reload();
}
