import type {
  DeleteOutcome,
  Person,
  PersonDetails,
  PersonKind,
  SaveOutcome,
} from "../business/person.ts";
import { unexpectedAnswer, type ApiClient } from "./apiClient.ts";
import { pageSize, readAllPages } from "./pages.ts";

const paths = {
  athletes: {
    all: "/api/v1/athletes",
    one: "/api/v1/athletes/{athleteId}",
  },
  referees: {
    all: "/api/v1/referees",
    one: "/api/v1/referees/{refereeId}",
  },
} as const;

/** Every athlete or referee registered, a page at a time. */
export function listPeople(
  client: ApiClient,
  kind: PersonKind,
): Promise<readonly Person[]> {
  const path = paths[kind].all;
  return readAllPages<Person>(async (page) => {
    const { data, response } = await client.GET(path, {
      params: { query: { page, size: pageSize } },
    });
    if (data === undefined) {
      throw unexpectedAnswer(path, response);
    }
    return { page: data.page, content: data.content.map(toPerson) };
  });
}

/** Creates one when `id` is absent, and otherwise replaces the details of the one it names. */
export async function savePerson(
  client: ApiClient,
  kind: PersonKind,
  { name, weightKg }: PersonDetails,
  id?: string,
): Promise<SaveOutcome> {
  const { path, method, response } =
    id === undefined
      ? await create(client, kind, name, weightKg)
      : await update(client, kind, id, name, weightKg);
  if (response.ok) {
    return "saved";
  }
  switch (response.status) {
    // 409: another write came in between. The caller reads the list again either way.
    case 400:
    case 409:
      return "refused";
    case 404:
      return "notFound";
    default:
      throw unexpectedAnswer(path, response, method);
  }
}

async function create(
  client: ApiClient,
  kind: PersonKind,
  name: string,
  weightKg: number | undefined,
) {
  const path = paths[kind].all;
  const { response } =
    kind === "athletes"
      ? await client.POST(paths.athletes.all, {
          body: { name, weightKg: weightKg ?? null },
        })
      : await client.POST(paths.referees.all, { body: { name } });
  return { path, method: "POST", response };
}

async function update(
  client: ApiClient,
  kind: PersonKind,
  id: string,
  name: string,
  weightKg: number | undefined,
) {
  const path = paths[kind].one;
  const { response } =
    kind === "athletes"
      ? await client.PUT(paths.athletes.one, {
          params: { path: { athleteId: id } },
          body: { name, weightKg: weightKg ?? null },
        })
      : await client.PUT(paths.referees.one, {
          params: { path: { refereeId: id } },
          body: { name },
        });
  return { path, method: "PUT", response };
}

/** One already gone counts as deleted. */
export async function deletePerson(
  client: ApiClient,
  kind: PersonKind,
  id: string,
): Promise<DeleteOutcome> {
  const { response } =
    kind === "athletes"
      ? await client.DELETE(paths.athletes.one, {
          params: { path: { athleteId: id } },
        })
      : await client.DELETE(paths.referees.one, {
          params: { path: { refereeId: id } },
        });
  if (response.ok) {
    return "deleted";
  }
  switch (response.status) {
    case 404:
      return "deleted";
    case 409:
      return "inUse";
    default:
      throw unexpectedAnswer(paths[kind].one, response, "DELETE");
  }
}

function toPerson({
  id,
  name,
  weightKg,
}: {
  readonly id: string;
  readonly name: string;
  readonly weightKg?: number | null;
}): Person {
  return { id, name, weightKg: weightKg ?? undefined };
}
