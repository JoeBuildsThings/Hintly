import { SubmitButton } from "@/components/submit-button";

import { setAcceptingMessages } from "../actions";

/** Server-rendered pause/resume control; works without JavaScript. */
export function PauseToggle({ accepting }: { accepting: boolean }) {
  return (
    <form action={setAcceptingMessages}>
      <input type="hidden" name="accepting" value={accepting ? "false" : "true"} />
      <SubmitButton
        variant={accepting ? "quiet" : "primary"}
        pendingLabel={accepting ? "Pausing..." : "Resuming..."}
      >
        {accepting ? "Pause new messages" : "Resume messages"}
      </SubmitButton>
    </form>
  );
}
