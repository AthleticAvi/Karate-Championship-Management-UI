// The few Node APIs the repo scripts use. The runtime's own types package is not an approved
// dependency; delete this file once it is, and list it in tsconfig.node.json `types` instead.

declare module "node:fs" {
  export function readFileSync(path: string, encoding: "utf8"): string;
}

declare const process: {
  readonly argv: readonly string[];
  exitCode: number | undefined;
};

declare const console: {
  error(...data: readonly unknown[]): void;
};
