import type {
  Athlete,
  Durations,
  Game,
  GameStatus,
  PanelMember,
  PanelRole,
  Result,
  SideName,
} from "./game.ts";

// A bout as it is set up and found: who fights, who officiates, and which one comes next. A bout
// is the backend's Kumite game; game.ts holds what happens on one.

export type Bout = {
  readonly id: string;
  readonly status: GameStatus;
  readonly aka: Athlete | undefined;
  readonly ao: Athlete | undefined;
  /** Also there before it is approved: `boutEnding` tells when it counts. */
  readonly result: Pick<Result, "outcome" | "winner"> | undefined;
};

export type BoutEnding =
  | { readonly kind: "won"; readonly winner: SideName }
  | { readonly kind: "draw" | "bothDisqualified" | "voided" };

export type BoutAthletes = {
  readonly akaId: string;
  readonly aoId: string;
};

export type PanelSeat = {
  readonly refereeId: string;
  readonly role: PanelRole;
};

/** What can still change on a bout that has been created. */
export type BoutAssignments = BoutAthletes & {
  readonly panel: readonly PanelSeat[];
};

export type NewBout = BoutAssignments & {
  readonly format: "ELIMINATION" | "ROUND_ROBIN";
  readonly isMedalBout: boolean;
  /** A tie-break between two athletes of a round robin. */
  readonly isExtraBout: boolean;
};

export type AssignmentChange =
  | {
      readonly kind: "athlete";
      readonly side: SideName;
      readonly athleteId: string;
    }
  | { readonly kind: "panelAdd"; readonly seat: PanelSeat }
  | { readonly kind: "panelRemove"; readonly refereeId: string };

export type CreateBoutOutcome =
  /** A bout is created with the backend's default length, `defaultDurationMs`. */
  | {
      readonly kind: "created";
      readonly boutId: string;
      readonly defaultDurationMs: number;
    }
  | { readonly kind: "refused" | "unavailable" };

export type ReassignOutcome = "saved" | "refused" | "unavailable";

/** `notSaved`: refused, or no answer, so the bout may still have the length it had. */
export type DurationOutcome = "saved" | "started" | "notSaved";

export type BoutLookup =
  | {
      readonly kind: "found";
      readonly aka: Athlete | undefined;
      readonly ao: Athlete | undefined;
      readonly panel: readonly PanelMember[];
      readonly durations: Durations;
    }
  /** `started`: its athletes and panel are no longer set up, though the backend would take them. */
  | { readonly kind: "started" | "unavailable" };

/** Started and not yet approved: the mat is busy with it. */
export function isInProgress(status: GameStatus): boolean {
  switch (status) {
    case "FIGHTING":
    case "TIME_UP":
    case "DECIDED":
      return true;
    case "NOT_STARTED":
    case "APPROVED":
    case "VOIDED":
      return false;
  }
}

/** How a finished bout ended: a result counts once it is approved. */
export function boutEnding({
  status,
  result,
}: Pick<Bout, "status" | "result">): BoutEnding | undefined {
  if (status === "VOIDED") {
    return { kind: "voided" };
  }
  if (status !== "APPROVED" || result === undefined) {
    return undefined;
  }
  if (result.winner !== undefined) {
    return { kind: "won", winner: result.winner };
  }
  // The backend gives a bout without a winner no other result.
  return { kind: result.outcome === "DRAW" ? "draw" : "bothDisqualified" };
}

export type ArrangedBouts = {
  readonly inProgress: readonly Bout[];
  /** The first one created comes first: the order they are fought in. */
  readonly waiting: readonly Bout[];
  /** The last one created comes first. */
  readonly finished: readonly Bout[];
};

/** Takes the bouts newest first, as the backend lists them. */
export function arrangeBouts(newestFirst: readonly Bout[]): ArrangedBouts {
  return {
    inProgress: newestFirst.filter(({ status }) => isInProgress(status)),
    waiting: newestFirst
      .filter(({ status }) => status === "NOT_STARTED")
      .toReversed(),
    finished: newestFirst.filter(
      ({ status }) => status === "APPROVED" || status === "VOIDED",
    ),
  };
}

/** The names a bout is found by. */
export function boutNames({ aka, ao }: Bout): string {
  return `${aka?.name ?? ""} ${ao?.name ?? ""}`;
}

/** The two athletes only trade places: the backend refuses one athlete on both sides, even briefly. */
export function isSideSwap(before: BoutAthletes, after: BoutAthletes): boolean {
  return after.akaId === before.aoId && after.aoId === before.akaId;
}

/**
 * The changes that turn one set of assignments into the other, in an order the backend takes: an
 * athlete leaves a side before they join the other, and a referee leaves the panel before anyone
 * joins it. Not for a side swap, which has no such order.
 */
export function assignmentChanges(
  before: BoutAssignments,
  after: BoutAssignments,
): readonly AssignmentChange[] {
  const aka: readonly AssignmentChange[] =
    after.akaId === before.akaId
      ? []
      : [{ kind: "athlete", side: "AKA", athleteId: after.akaId }];
  const ao: readonly AssignmentChange[] =
    after.aoId === before.aoId
      ? []
      : [{ kind: "athlete", side: "AO", athleteId: after.aoId }];
  const isKept = (seat: PanelSeat, panel: readonly PanelSeat[]) =>
    panel.some(
      ({ refereeId, role }) =>
        refereeId === seat.refereeId && role === seat.role,
    );
  return [
    ...(after.akaId === before.aoId ? [...ao, ...aka] : [...aka, ...ao]),
    ...before.panel
      .filter((seat) => !isKept(seat, after.panel))
      .map(({ refereeId }) => ({ kind: "panelRemove", refereeId }) as const),
    ...after.panel
      .filter((seat) => !isKept(seat, before.panel))
      .map((seat) => ({ kind: "panelAdd", seat }) as const),
  ];
}

/** The role the next referee most likely takes: one referee leads, the others judge. */
export function nextRole(panel: readonly Pick<PanelSeat, "role">[]): PanelRole {
  return panel.some(({ role }) => role === "REFEREE") ? "JUDGE" : "REFEREE";
}

/** What the setup form needs of a game that was read whole. */
export function boutOf({
  status,
  aka,
  ao,
  panel,
  durations,
}: Game): BoutLookup {
  if (status !== "NOT_STARTED") {
    return { kind: "started" };
  }
  return {
    kind: "found",
    aka: aka.athlete,
    ao: ao.athlete,
    panel,
    durations,
  };
}

/** The lengths to choose from, shortest first: those offered, and the one a bout already has. */
export function durationChoices(
  offeredMs: readonly number[],
  chosenMs: number | undefined,
): readonly number[] {
  const all = chosenMs === undefined ? offeredMs : [...offeredMs, chosenMs];
  return [...new Set(all)].toSorted((first, second) => first - second);
}
