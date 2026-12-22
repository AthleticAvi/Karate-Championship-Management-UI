import {
  assignmentChanges,
  boutOf,
  type DurationOutcome,
} from "../business/bout.ts";
import { inNameOrder, type PersonKind } from "../business/person.ts";
import { createChosenBoutStore } from "../data/chosenBoutStore.ts";
import { createListingStore } from "../data/listingStore.ts";
import { createAccount, deleteAccount } from "../gateways/accounts.ts";
import type { ApiClient } from "../gateways/apiClient.ts";
import { createBout, listBouts, recordAssignment } from "../gateways/bouts.ts";
import { getGame, getGameWithSettings } from "../gateways/kumiteGames.ts";
import { deletePerson, listPeople, savePerson } from "../gateways/people.ts";
import type {
  ControlSetup,
  PeopleSetup,
} from "../screens/control/setup/ports.ts";

/** What the control window prepares a championship with, wired to the signed-in user's client. */
export function createControlSetup(client: ApiClient): ControlSetup {
  const bouts = createListingStore(() => listBouts(client), reportError);
  return {
    athletes: createPeopleSetup(client, "athletes"),
    referees: createPeopleSetup(client, "referees"),
    bouts: {
      list: bouts,
      read: (boutId) =>
        orUnavailable(
          async () => {
            const lookup = await getGame(
              client,
              boutId,
              new AbortController().signal,
            );
            return lookup.kind === "found"
              ? boutOf(lookup.game)
              : { kind: "unavailable" };
          },
          { kind: "unavailable" },
        ),
      offeredDurations: (boutId) =>
        orUnavailable<readonly number[]>(async () => {
          const lookup = await getGame(
            client,
            boutId,
            new AbortController().signal,
          );
          return lookup.kind === "found" ? lookup.game.durations.offeredMs : [];
        }, []),
      setDuration: (boutId, durationMs) =>
        orUnavailable<DurationOutcome>(
          async () => {
            const read = await getGameWithSettings(client, boutId);
            if (read === undefined) {
              return "notSaved";
            }
            const bout = boutOf(read.game);
            if (bout.kind !== "found") {
              return "started";
            }
            // Set already, as when a write landed and its answer was lost.
            if (bout.durations.durationMs === durationMs) {
              return "saved";
            }
            const outcome = await read.writeDuration(durationMs);
            return outcome === "saved" ? outcome : "notSaved";
          },
          "notSaved",
          bouts,
        ),
      create: (bout) =>
        orUnavailable(
          () => createBout(client, bout),
          { kind: "unavailable" },
          bouts,
        ),
      reassign: (boutId, before, after) =>
        orUnavailable(
          async () => {
            // One after another: each is checked against the bout the one before it left.
            for (const change of assignmentChanges(before, after)) {
              const outcome = await recordAssignment(
                client,
                boutId,
                crypto.randomUUID(),
                change,
              );
              if (outcome === "refused") {
                return outcome;
              }
            }
            return "saved";
          },
          "unavailable",
          bouts,
        ),
    },
    accounts: {
      create: (account) =>
        orUnavailable(() => createAccount(client, account), "unavailable"),
      remove: (username) =>
        orUnavailable(() => deleteAccount(client, username), "unavailable"),
    },
    chosenBout: createChosenBoutStore(),
  };
}

function createPeopleSetup(client: ApiClient, kind: PersonKind): PeopleSetup {
  const list = createListingStore(
    async () => inNameOrder(await listPeople(client, kind)),
    reportError,
  );
  return {
    list,
    save: (details, id) =>
      orUnavailable(
        () => savePerson(client, kind, details, id),
        "unavailable",
        list,
      ),
    remove: (id) =>
      orUnavailable(() => deletePerson(client, kind, id), "unavailable", list),
  };
}

/**
 * Runs a command and answers `unavailable` when it throws. The list it changes is then read
 * again, whatever the answer: without one, only the list tells whether the change was made. The
 * answer waits for that, so what it says is on the list already.
 */
async function orUnavailable<Outcome>(
  run: () => Promise<Outcome>,
  unavailable: Outcome,
  changed?: { readonly reload: () => Promise<void> },
): Promise<Outcome> {
  try {
    return await run();
  } catch (error) {
    reportError(error);
    return unavailable;
  } finally {
    await changed?.reload();
  }
}

function reportError(error: unknown): void {
  // It names the status and the correlation id, never what was sent.
  console.error(error);
}
