import { describe, expect, it } from "vitest";
import { evaluateQuota, MAX_MUSEUM_BYTES, MAX_MUSEUM_OBJECTS } from "./quota";

const limits = { bytes: 1000, objects: 10 };

describe("evaluateQuota", () => {
  it("上限内なら通す", () => {
    expect(evaluateQuota({ bytes: 100, objects: 1 }, { bytes: 100, objects: 1 }, limits)).toEqual({ ok: true });
  });

  it("ちょうど上限は通す", () => {
    expect(evaluateQuota({ bytes: 900, objects: 9 }, { bytes: 100, objects: 1 }, limits)).toEqual({ ok: true });
  });

  it("容量超過は bytes を返す", () => {
    const decision = evaluateQuota({ bytes: 1000, objects: 1 }, { bytes: 1 }, limits);
    expect(decision).toEqual({ ok: false, reason: "bytes", used: 1000, limit: 1000 });
  });

  it("件数超過は objects を返す", () => {
    const decision = evaluateQuota({ bytes: 0, objects: 10 }, { objects: 1 }, limits);
    expect(decision).toEqual({ ok: false, reason: "objects", used: 10, limit: 10 });
  });

  it("容量を先に判定する", () => {
    const decision = evaluateQuota({ bytes: 1000, objects: 10 }, { bytes: 1, objects: 1 }, limits);
    expect(decision.ok).toBe(false);
    if (!decision.ok) expect(decision.reason).toBe("bytes");
  });

  it("既定の上限は 5GB / 20,000件", () => {
    expect(MAX_MUSEUM_BYTES).toBe(5 * 1024 * 1024 * 1024);
    expect(MAX_MUSEUM_OBJECTS).toBe(20_000);
  });
});