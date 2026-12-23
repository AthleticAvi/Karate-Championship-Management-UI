import { http, HttpResponse, type HttpHandler } from "msw/http";
import { sse } from "msw/sse";
import type { components } from "../../gateways/apiSchema.ts";
import { aGameView, aSideView } from "../../gateways/gameViewFixture.ts";

// A stand-in for the backend's setup endpoints that remembers what it is told, so a test sees a
// change come back on the list, as in the real one.

type Schemas = components["schemas"];
type Person = Schemas["AthleteResponse"];
type Account = Schemas["AccountResponse"];
export type Game = {
  readonly id: string;
  readonly status: Schemas["KumiteGameSummaryResponse"]["status"];
  readonly aka: string;
  readonly ao: string;
  readonly panel: readonly Schemas["PanelMemberRequest"][];
  /** The default, 3:00, when absent. */
  readonly durationMs?: number;
  /** None when absent. */
  readonly result?: Schemas["ResultSummaryResponse"];
};

/** One page of a list that has no other. */
export function aPage(content: readonly unknown[]) {
  return {
    content,
    page: {
      size: 100,
      number: 0,
      totalElements: content.length,
      totalPages: 1,
    },
  };
}

export type Championship = {
  athletes: readonly Person[];
  referees: readonly Person[];
  /** Newest first, as the backend lists them. */
  games: readonly Game[];
  accounts: readonly Account[];
  /** Each write received: its method, its path and its body. */
  readonly writes: {
    readonly method: string;
    readonly path: string;
    readonly body: unknown;
  }[];
  readonly handlers: readonly HttpHandler[];
};

export function anAthlete(id: string, name: string, weightKg?: number): Person {
  return { id, name, weightKg: weightKg ?? null };
}

export function aChampionship(
  start: Partial<Pick<Championship, "athletes" | "referees" | "games">> = {},
): Championship {
  const problem = (status: number) => new HttpResponse(null, { status });
  let lastId = 0;
  const newId = () => {
    lastId += 1;
    return `new-${String(lastId)}`;
  };
  const participant = (people: readonly { id: string; name: string }[]) => {
    return (id: string) => {
      const found = people.find((person) => person.id === id);
      return { id, name: found?.name ?? null, known: found !== undefined };
    };
  };
  const summary = ({ id, status, aka, ao, result }: Game) => ({
    id,
    status,
    aka: { colour: "red", athlete: participant(state.athletes)(aka) },
    ao: { colour: "blue", athlete: participant(state.athletes)(ao) },
    currentResult: result ?? null,
  });
  const view = ({ id, status, aka, ao, panel, durationMs }: Game) =>
    aGameView({
      id,
      settings: {
        ...aGameView().settings,
        ...(durationMs === undefined ? {} : { durationMs }),
      },
      status,
      // As in the real one: only the time tells two reads of one version apart.
      serverTime: new Date().toISOString(),
      aka: aSideView({ athlete: participant(state.athletes)(aka) }),
      ao: aSideView({ athlete: participant(state.athletes)(ao) }),
      panel: panel.map(({ refereeId, role }) => ({
        referee: participant(state.referees)(refereeId),
        role,
      })),
    });
  async function received<T>(request: Request): Promise<T> {
    const text = await request.text();
    const body = (text === "" ? undefined : JSON.parse(text)) as T;
    state.writes.push({
      method: request.method,
      path: new URL(request.url).pathname,
      body,
    });
    return body;
  }
  function peopleHandlers(kind: "athletes" | "referees"): HttpHandler[] {
    const all = `/api/v1/${kind}`;
    const isInBout = (id: string) =>
      state.games.some(
        ({ aka, ao, panel }) =>
          aka === id ||
          ao === id ||
          panel.some(({ refereeId }) => refereeId === id),
      );
    return [
      http.get(all, () => HttpResponse.json(aPage(state[kind]))),
      http.post(all, async ({ request }) => {
        const body = await received<Omit<Person, "id">>(request);
        const created = { id: newId(), ...body };
        state[kind] = [...state[kind], created];
        return HttpResponse.json(created, { status: 201 });
      }),
      http.put(`${all}/:id`, async ({ request, params }) => {
        const body = await received<Omit<Person, "id">>(request);
        state[kind] = state[kind].map((person) =>
          person.id === params.id ? { ...person, ...body } : person,
        );
        return HttpResponse.json({ id: params.id, ...body });
      }),
      http.delete(`${all}/:id`, async ({ request, params }) => {
        await received(request);
        if (isInBout(String(params.id))) {
          return problem(409);
        }
        state[kind] = state[kind].filter(({ id }) => id !== params.id);
        return problem(204);
      }),
    ];
  }

  const state: Championship = {
    athletes: [],
    referees: [],
    games: [],
    accounts: [
      { username: "keeper", role: "SCOREKEEPER" },
      { username: "admin", role: "ADMIN" },
    ],
    ...start,
    writes: [],
    handlers: [
      http.get("/api/v1/me", ({ request }) => {
        const [name] = atob(
          (request.headers.get("authorization") ?? "").replace("Basic ", ""),
        ).split(":");
        const account = state.accounts.find(
          ({ username }) => username === name,
        );
        return account === undefined
          ? problem(401)
          : HttpResponse.json(account);
      }),
      ...peopleHandlers("athletes"),
      ...peopleHandlers("referees"),
      http.get("/api/v1/kumite-games", () =>
        HttpResponse.json(aPage(state.games.map(summary))),
      ),
      http.post("/api/v1/kumite-games", async ({ request }) => {
        const body = await received<Schemas["KumiteGameRequest"]>(request);
        const game: Game = {
          id: newId(),
          status: "NOT_STARTED",
          aka: body.akaAthleteId,
          ao: body.aoAthleteId,
          panel: body.panel ?? [],
        };
        state.games = [game, ...state.games];
        return HttpResponse.json(
          { game: view(game), raisedWarnings: [] },
          { status: 201 },
        );
      }),
      http.get("/api/v1/kumite-games/:id", ({ params }) => {
        const game = state.games.find(({ id }) => id === params.id);
        return game === undefined
          ? problem(404)
          : HttpResponse.json(view(game));
      }),
      http.get("/api/v1/kumite-games/:id/full-view", ({ params }) => {
        const game = state.games.find(({ id }) => id === params.id);
        return game === undefined
          ? problem(404)
          : HttpResponse.json(view(game));
      }),
      sse("/api/v1/kumite-games/:id/changes", () => undefined),
      http.post(
        "/api/v1/kumite-games/:id/assignments",
        async ({ request, params }) => {
          const change = await received<Schemas["AssignmentRequest"]>(request);
          state.games = state.games.map((game) =>
            game.id === params.id ? assigned(game, change) : game,
          );
          return HttpResponse.json({});
        },
      ),
      http.put(
        "/api/v1/kumite-games/:id/settings",
        async ({ request, params }) => {
          const { durationMs } =
            await received<Schemas["SettingsRequest"]>(request);
          state.games = state.games.map((game) =>
            game.id === params.id ? { ...game, durationMs } : game,
          );
          return HttpResponse.json({});
        },
      ),
      http.post("/api/v1/accounts", async ({ request }) => {
        const { username, role } =
          await received<Schemas["AccountRequest"]>(request);
        if (state.accounts.some((account) => account.username === username)) {
          return problem(409);
        }
        state.accounts = [...state.accounts, { username, role }];
        return HttpResponse.json({ username, role }, { status: 201 });
      }),
      http.delete("/api/v1/accounts/:username", async ({ request, params }) => {
        await received(request);
        const account = state.accounts.find(
          ({ username }) => username === params.username,
        );
        if (account === undefined) {
          return problem(404);
        }
        const admins = state.accounts.filter(({ role }) => role === "ADMIN");
        if (account.role === "ADMIN" && admins.length === 1) {
          return problem(409);
        }
        state.accounts = state.accounts.filter((other) => other !== account);
        return problem(204);
      }),
    ],
  };
  return state;
}

function assigned(
  game: Game,
  { kind, side, athleteId, refereeId, role }: Schemas["AssignmentRequest"],
): Game {
  switch (kind) {
    case "ATHLETE":
      return side === "AKA"
        ? { ...game, aka: athleteId ?? "" }
        : { ...game, ao: athleteId ?? "" };
    case "PANEL_ADD":
      return {
        ...game,
        panel: [
          ...game.panel,
          { refereeId: refereeId ?? "", role: role ?? "JUDGE" },
        ],
      };
    case "PANEL_REMOVE":
      return {
        ...game,
        panel: game.panel.filter((seat) => seat.refereeId !== refereeId),
      };
  }
}
