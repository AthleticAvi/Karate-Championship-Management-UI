import { describe, expect, it, vi } from "vitest";
import { loadThemeFonts } from "./themeFonts.ts";

function valueOf(theme: string, name: string) {
  return `"${theme} ${name}", serif`;
}

describe("loadThemeFonts", () => {
  it("asks for every font of each theme, with the digits the settings ask for", async () => {
    const load = vi.fn<FontFaceSet["load"]>().mockResolvedValue([]);

    await loadThemeFonts(["dark", "refined"], "easternArabic", {
      valueOf,
      fonts: { load },
    });

    expect(load.mock.calls).toEqual([
      ['1em "dark --font-arabic", serif', "aا"],
      ['1em "dark --font-latin", serif', "aا"],
      ['1em "dark --font-digits", serif', "١٠:"],
      ['1em "refined --font-arabic", serif', "aا"],
      ['1em "refined --font-latin", serif', "aا"],
      ['1em "refined --font-digits", serif', "١٠:"],
    ]);
  });

  it("waits for the last of them", async () => {
    let finish: ((faces: FontFace[]) => void) | undefined;
    const last = new Promise<FontFace[]>((resolve) => {
      finish = resolve;
    });
    const load = vi
      .fn<FontFaceSet["load"]>()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockReturnValueOnce(last);
    const done = vi.fn();

    const loading = loadThemeFonts(["dark"], "western", {
      valueOf,
      fonts: { load },
    }).then(done);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(done).not.toHaveBeenCalled();
    finish?.([]);
    await loading;

    expect(done).toHaveBeenCalledOnce();
  });

  it("goes on without a font that fails or never comes", async () => {
    const load = vi
      .fn<FontFaceSet["load"]>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockReturnValue(new Promise(() => undefined));

    await expect(
      loadThemeFonts(["dark"], "western", {
        valueOf,
        fonts: { load },
        limitMs: 1,
      }),
    ).resolves.toBeUndefined();
  });
});
