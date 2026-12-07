// Testing Library unmounts after each test only where afterEach is a global, and Vitest's globals
// are off: https://testing-library.com/docs/react-testing-library/setup
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});
