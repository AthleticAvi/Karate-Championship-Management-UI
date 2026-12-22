import type { components } from "./apiSchema.ts";

type Page<T> = {
  readonly content: readonly T[];
  readonly page: components["schemas"]["PageMetadata"];
};

// The most items the backend puts on a page. It cuts a larger size to this without saying so.
export const pageSize = 100;

/** Every item of a paged list, in its order. */
export async function readAllPages<T>(
  readPage: (page: number) => Promise<Page<T>>,
): Promise<readonly T[]> {
  const first = await readPage(0);
  const others = Array(Math.max(first.page.totalPages - 1, 0)).keys();
  const rest = await Promise.all(
    [...others].map((index) => readPage(index + 1)),
  );
  return [first, ...rest].flatMap(({ content }) => content);
}
