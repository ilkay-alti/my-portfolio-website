import { describe, expect, it } from "vitest";
import {
  clearFrameBuffer,
  createFrameBuffer,
  setPixel,
  clampByte,
  sampleDayForLayer,
} from "@/engine/led/framebuffer";
import {
  FONT_5X7,
  FONT_5X9,
  getGlyph5x7,
  getGlyph5x9,
  toAsciiUpper,
  toTurkishUpper,
} from "@/engine/led/fonts";
import {
  getGridDimensions,
  LED_LAYER_FILTERS,
  LED_MODES,
  LED_TAG,
  LedMatrixEngine,
} from "@/engine/led";
import { loadTelemetryServer } from "@/lib/telemetry";

function hasLitPixels(data: Uint8Array): boolean {
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 0) return true;
  }
  return false;
}

describe("LED Framebuffer & Pixel Helpers", () => {
  it("creates 53x7 (371 cells) and 64x16 (1024 cells) RGBA buffers", () => {
    const fb53 = createFrameBuffer("53x7");
    expect(fb53.width).toBe(53);
    expect(fb53.height).toBe(7);
    expect(fb53.data.byteLength).toBe(53 * 7 * 4);

    const fb64 = createFrameBuffer("64x16");
    expect(fb64.width).toBe(64);
    expect(fb64.height).toBe(16);
    expect(fb64.data.byteLength).toBe(64 * 16 * 4);
  });

  it("clamps bytes and ignores out-of-bounds setPixel calls", () => {
    expect(clampByte(-10)).toBe(0);
    expect(clampByte(127.9)).toBe(127);
    expect(clampByte(300)).toBe(255);

    const fb = createFrameBuffer("53x7");
    setPixel(fb, 2, 3, 280, -5, LED_TAG.REVIEW, 190);
    const idx = (3 * 53 + 2) * 4;
    expect(fb.data[idx]).toBe(255);
    expect(fb.data[idx + 1]).toBe(0);
    expect(fb.data[idx + 2]).toBe(LED_TAG.REVIEW);
    expect(fb.data[idx + 3]).toBe(190);

    // Out-of-bounds writes must safely no-op
    setPixel(fb, -1, 0, 255, 255, 1);
    setPixel(fb, 53, 0, 255, 255, 1);
    setPixel(fb, 0, -1, 255, 255, 1);
    setPixel(fb, 0, 7, 255, 255, 1);

    clearFrameBuffer(fb);
    expect(hasLitPixels(fb.data)).toBe(false);
  });

  it("samples day telemetry accurately across all layer filters", () => {
    expect(sampleDayForLayer(undefined, "ALL").intensity).toBe(0);

    const zeroDay = {
      date: "2026-01-01",
      week: 0,
      weekday: 0,
      commits: 0,
      reviews: 0,
      prs: 0,
      total: 0,
      level: 0 as const,
    };
    expect(sampleDayForLayer(zeroDay, "COMMIT").tag).toBe(LED_TAG.IDLE);

    const reviewHeavy = {
      date: "2026-01-02",
      week: 0,
      weekday: 1,
      commits: 3,
      reviews: 4,
      prs: 1,
      total: 8,
      level: 3 as const,
    };
    expect(sampleDayForLayer(reviewHeavy, "ALL").tag).toBe(LED_TAG.REVIEW);
    expect(sampleDayForLayer(reviewHeavy, "COMMIT").tag).toBe(LED_TAG.COMMIT);
    expect(sampleDayForLayer(reviewHeavy, "REVIEW").hdrBoost).toBeGreaterThan(0);
    expect(sampleDayForLayer(reviewHeavy, "PR").tag).toBe(LED_TAG.PR);

    const prHeavy = {
      ...reviewHeavy,
      commits: 2,
      reviews: 0,
      prs: 3,
      total: 5,
    };
    expect(sampleDayForLayer(prHeavy, "ALL").tag).toBe(LED_TAG.PR);

    const commitHeavy = {
      ...reviewHeavy,
      commits: 10,
      reviews: 0,
      prs: 0,
      total: 10,
    };
    expect(sampleDayForLayer(commitHeavy, "ALL").tag).toBe(LED_TAG.COMMIT);
  });
});

describe("LED Fonts & Turkish Diacritics", () => {
  it("contains 5x9 glyphs for all Turkish uppercase diacritics", () => {
    for (const ch of ["Ç", "Ğ", "İ", "Ö", "Ş", "Ü"]) {
      const glyph = FONT_5X9[ch];
      expect(glyph).toBeDefined();
      expect(glyph).toHaveLength(9);
      for (const row of glyph) {
        expect(row).toHaveLength(5);
      }
    }
    expect(FONT_5X7["A"]).toHaveLength(7);
  });

  it("handles Turkish-aware uppercase and ASCII transliteration", () => {
    expect(toTurkishUpper("çğıiöşü")).toBe("ÇĞIİÖŞÜ");
    expect(toAsciiUpper("çğıiöşü")).toBe("CGIIOSU");
    expect(getGlyph5x9("§")).toEqual(FONT_5X9[" "]);
    expect(getGlyph5x7("§")).toEqual(FONT_5X7[" "]);
  });
});

describe("LedMatrixEngine — All Modes & Grids", () => {
  const telemetry = loadTelemetryServer();

  it("returns valid dimensions for both grid sizes", () => {
    expect(getGridDimensions("53x7")).toEqual({
      width: 53,
      height: 7,
      subGridOffsetX: 0,
      subGridOffsetY: 0,
    });
    expect(getGridDimensions("64x16")).toEqual({
      width: 64,
      height: 16,
      subGridOffsetX: 5,
      subGridOffsetY: 9,
    });
  });

  it("switches grids, steps cleanly across every LED mode, and renders pixels", () => {
    const engine = new LedMatrixEngine(telemetry, "53x7");
    expect(engine.getGridSize()).toBe("53x7");
    expect(engine.getDimensions().width).toBe(53);

    // Same-grid call is safe no-op
    engine.setGridSize("53x7");

    for (const grid of ["53x7", "64x16"] as const) {
      engine.setGridSize(grid);
      expect(engine.getGridSize()).toBe(grid);

      for (const mode of LED_MODES) {
        engine.resetSimulations();
        if (mode === "FIREWORKS_2027") {
          engine.triggerBurst(20, 3);
        }
        let fb = engine.step(0.05, 1.5, {
          mode,
          layer: "ALL",
          marqueeText: "MATRIXFOLIO ÇĞIİÖŞÜ 2027",
          staticSnapshot: false,
          nowMs: Date.UTC(2026, 11, 30, 12, 0, 0),
        });
        // Run a few more simulation ticks so particle/life/snake states advance
        for (let t = 1; t <= 4; t++) {
          fb = engine.step(0.08, 1.5 + t * 0.08, {
            mode,
            layer: LED_LAYER_FILTERS[t % LED_LAYER_FILTERS.length],
            marqueeText: "MATRIXFOLIO ÇĞIİÖŞÜ 2027",
            staticSnapshot: false,
            nowMs: Date.UTC(2026, 11, 30, 12, 0, t),
          });
        }
        expect(fb.data.byteLength).toBe(
          engine.getDimensions().width * engine.getDimensions().height * 4
        );
        expect(hasLitPixels(fb.data)).toBe(true);

        // Static snapshot branch
        const snap = engine.step(0.016, 0, {
          mode,
          layer: "ALL",
          marqueeText: "2027",
          staticSnapshot: true,
          nowMs: Date.UTC(2027, 0, 2, 0, 0, 0),
        });
        expect(snap.width).toBe(engine.getDimensions().width);
      }
    }
  });

  it("supports triggerBurst default args and inspectCell zones", () => {
    const engine = new LedMatrixEngine(telemetry, "64x16");
    engine.triggerBurst();
    engine.step(0.05, 0.5, {
      mode: "HEATMAP_3D",
      layer: "ALL",
      marqueeText: "HELLO",
      staticSnapshot: true,
    });

    expect(engine.inspectCell(-1, 0)).toBeNull();
    expect(engine.inspectCell(64, 0)).toBeNull();
    expect(engine.inspectCell(0, 16)).toBeNull();

    const ribbonCell = engine.inspectCell(10, 2);
    expect(ribbonCell?.zone).toBe("ribbon");
    expect(ribbonCell?.day).toBeNull();

    const canvasCell = engine.inspectCell(0, 12);
    expect(canvasCell?.zone).toBe("canvas");

    const heatmapCell = engine.inspectCell(10, 12);
    expect(heatmapCell?.zone).toBe("heatmap");
  });
});
