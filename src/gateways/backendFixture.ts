import { createApiClient } from "./apiClient.ts";

type Answer = { readonly status: number; readonly body?: unknown };

/** A client whose backend gives these answers in turn, and what it was sent. */
export function aBackend(...answers: readonly Answer[]) {
  const sent: {
    readonly method: string;
    readonly path: string;
    readonly body: unknown;
  }[] = [];
  const left = answers.values();
  const client = createApiClient({
    baseUrl: "http://127.0.0.1:8787",
    fetch: async (request) => {
      const { pathname, search } = new URL(request.url);
      const text = await request.text();
      sent.push({
        method: request.method,
        path: `${pathname}${search}`,
        body: text === "" ? undefined : JSON.parse(text),
      });
      const { value } = left.next();
      if (value === undefined) {
        throw new Error("The test gave no answer for this request.");
      }
      const { status, body } = value;
      return new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: {
          "Content-Type": "application/json",
          "X-Correlation-ID": "c-1",
        },
      });
    },
  });
  return { client, sent };
}

export function aPageOf(content: readonly unknown[], totalPages = 1) {
  return {
    content,
    page: { size: 100, number: 0, totalElements: 0, totalPages },
  };
}
