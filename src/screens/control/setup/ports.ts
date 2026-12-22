import type {
  CreateAccountOutcome,
  DeleteAccountOutcome,
  NewAccount,
} from "../../../business/account.ts";
import type {
  Bout,
  BoutAssignments,
  BoutLookup,
  CreateBoutOutcome,
  DurationOutcome,
  NewBout,
  ReassignOutcome,
} from "../../../business/bout.ts";
import type {
  DeleteOutcome,
  Person,
  PersonDetails,
  SaveOutcome,
} from "../../../business/person.ts";
import type { ChosenBoutStore } from "../../../data/chosenBoutStore.ts";
import type { ListingStore } from "../../../data/listingStore.ts";

// What the setup views need, which src/app/controlSetup.ts wires to the backend. No call rejects:
// a failure is one of its answers. A change reads its list again by itself.

export type PeopleSetup = {
  readonly list: ListingStore<Person>;
  /** Creates one when `id` is absent. */
  readonly save: (details: PersonDetails, id?: string) => Promise<SaveOutcome>;
  readonly remove: (id: string) => Promise<DeleteOutcome>;
};

export type BoutsSetup = {
  readonly list: ListingStore<Bout>;
  readonly read: (boutId: string) => Promise<BoutLookup>;
  readonly create: (bout: NewBout) => Promise<CreateBoutOutcome>;
  readonly reassign: (
    boutId: string,
    before: BoutAssignments,
    after: BoutAssignments,
  ) => Promise<ReassignOutcome>;
  /** The lengths the backend offers, as that bout holds them. None when it cannot be read. */
  readonly offeredDurations: (boutId: string) => Promise<readonly number[]>;
  /** Changes only the length of a bout that has not started. */
  readonly setDuration: (
    boutId: string,
    durationMs: number,
  ) => Promise<DurationOutcome>;
};

export type AccountsSetup = {
  readonly create: (account: NewAccount) => Promise<CreateAccountOutcome>;
  readonly remove: (username: string) => Promise<DeleteAccountOutcome>;
};

export type ControlSetup = {
  readonly athletes: PeopleSetup;
  readonly referees: PeopleSetup;
  readonly bouts: BoutsSetup;
  readonly accounts: AccountsSetup;
  readonly chosenBout: ChosenBoutStore;
};
