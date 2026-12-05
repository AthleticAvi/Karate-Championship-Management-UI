// Keeps api/openapi.yaml, the copy the API types are generated from, equal to the backend's own
// api/openapi.yaml. The backend owns the contract; this repo never edits its copy by hand.

export const specCopy = "api/openapi.yaml";

export type Outcome = { readonly exitCode: 0 | 1; readonly message: string };

/** The backend's spec inside BACKEND_DIR, or undefined when BACKEND_DIR is unset or empty. */
export function backendSpec(
  backendDir: string | undefined,
): string | undefined {
  return backendDir ? `${backendDir}/api/openapi.yaml` : undefined;
}

/** Compares the copy with the backend's spec, byte for byte: both are pinned to LF. */
export function compareSpecs(copy: string, backend: string): Outcome {
  return copy === backend
    ? { exitCode: 0, message: `${specCopy} matches the backend's spec` }
    : {
        exitCode: 1,
        message: `${specCopy} differs from the backend's spec. Refresh it: npm run api:refresh`,
      };
}
