import type { components } from "./apiSchema.ts";

// The backend's public game view and its stream, made up for tests.

type Schemas = components["schemas"];
type GameView = Schemas["KumiteGameResponse_Public"];
type SideView = Schemas["SideResponse_Public"];

export function aSideView(fields: Partial<SideView> = {}): SideView {
  return {
    colour: "red",
    athlete: { id: "athlete-1", name: "عبد الرحمن", known: true },
    senshu: false,
    medicalClock: { running: false, remainingMs: 600_000 },
    total: 0,
    ipponCount: 0,
    wazaAriCount: 0,
    chuiCount: 0,
    hansokuChuiCount: 0,
    hansokuCount: 0,
    shikkakuCount: 0,
    disqualified: false,
    effectiveScore: {
      total: 0,
      ipponCount: 0,
      wazaAriCount: 0,
      addedPoints: 0,
    },
    scores: [],
    penalties: [],
    ...fields,
  };
}

export function aGameView(fields: Partial<GameView> = {}): GameView {
  return {
    id: "game-1",
    version: 1,
    format: "ELIMINATION",
    medalGame: false,
    extraGame: false,
    settings: {
      durationMs: 180_000,
      durationsOfferedMs: [120_000, 180_000],
      pointValues: {},
      leadToWin: 8,
      finalWindowMs: 15_000,
      lateScoreWindowMs: 1000,
      chuiLimit: 3,
      roundRobinForfeitPoints: 4,
      addTimeStepsMs: [10_000, 20_000, 30_000],
      medicalTimeMs: 600_000,
      timeShownToleranceMs: 1000,
      pauseDelayLimitMs: 1000,
      panelLimit: null,
      rulebookVersion: "test",
    },
    status: "FIGHTING",
    exchange: 1,
    mainClock: { running: false, remainingMs: 180_000 },
    aka: aSideView(),
    ao: aSideView({ colour: "blue", athlete: null }),
    panel: [],
    assignments: [],
    clockActions: [],
    senshuClosed: false,
    senshuRecords: [],
    amendments: [],
    results: [],
    currentResult: null,
    suggestedResult: null,
    statusChanges: [],
    serverTime: "2027-01-02T09:00:00Z",
    ...fields,
  };
}

/** Node has no EventSource. This one opens, sends, drops and fails when the test says so. */
export class FakeEventSource extends EventTarget {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the platform's own name
  static readonly CLOSED = 2;
  static readonly opened: FakeEventSource[] = [];
  readonly url: string;
  readyState = 0;

  constructor(url: string) {
    super();
    this.url = url;
    FakeEventSource.opened.push(this);
  }

  close(): void {
    this.readyState = FakeEventSource.CLOSED;
  }

  open(): void {
    this.readyState = 1;
    this.dispatchEvent(new Event("open"));
  }

  send(change: Schemas["GameChangeResponse_Public"]): void {
    this.dispatchEvent(
      new MessageEvent("message", { data: JSON.stringify(change) }),
    );
  }

  /** The connection was lost: the browser opens it again by itself. */
  drop(): void {
    this.readyState = 0;
    this.dispatchEvent(new Event("error"));
  }

  /** The answer was no stream: the browser gives up. */
  fail(): void {
    this.readyState = FakeEventSource.CLOSED;
    this.dispatchEvent(new Event("error"));
  }
}

/** The scorekeeper's view, whose clock the backend stopped itself in these entries. */
export function aFullGameView(
  interruptionIds: readonly string[] = [],
  fields: Partial<Omit<GameView, "clockActions">> = {},
) {
  const actions = ["start-1", ...interruptionIds].map((id, index) => ({
    timer: "MAIN",
    side: null,
    action: interruptionIds.includes(id) ? "PAUSE" : "START",
    timeShownMs: 0,
    amountMs: null,
    pauseReason: null,
    meta: {
      id,
      order: index + 1,
      recordedAt: "2027-01-02T09:00:00Z",
      recordedBy: "keeper",
      raisedWarnings: interruptionIds.includes(id) ? ["CLOCK_INTERRUPTED"] : [],
    },
  }));
  return { ...aGameView(), ...fields, clockActions: actions };
}
