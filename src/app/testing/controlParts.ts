import { onTestFinished } from "vitest";
import { createControlScoring } from "../controlScoring.ts";
import type { ControlSession } from "../controlSession.ts";
import { createControlSetup } from "../controlSetup.ts";

/** What the entry point builds for the control window once it has a session. */
export function controlParts({ client }: Pick<ControlSession, "client">) {
  const controlSetup = createControlSetup(client);
  // A chosen bout is followed until another is chosen, whatever is on the page.
  onTestFinished(controlSetup.chosenBout.clear);
  return {
    controlSetup,
    controlScoring: createControlScoring(client, controlSetup.chosenBout),
  };
}
