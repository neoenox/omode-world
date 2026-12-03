import { describe, expect, it } from "vitest";
import { ageInDays, ageParts, formatAge, isDateString, toDateString } from "./age";

describe("age", () => {
  it("誕生日の前日は1ヶ月少ない", () => {
    const parts = ageParts("2020-04-01", "2026-03-31");
    expect(parts.totalMonths).toBe(71);
    expect(formatAge(parts)).toBe("5歳11ヶ月");
  });

  it("誕生日当日はちょうど加算される", () => {
    expect(formatAge(ageParts("2020-04-01", "2026-04-01"))).toBe("6歳");
  });

  it("1歳未満は月だけで表示する", () => {
    expect(formatAge(ageParts("2025-01-15", "2025-09-20"))).toBe("8ヶ月");
  });

  it("生まれる前の日付は0ヶ月", () => {
    expect(formatAge(ageParts("2025-01-01", "2024-01-01"))).toBe("0ヶ月");
  });

  it("日数はUTCで計算する", () => {
    expect(ageInDays("2026-03-01", "2026-03-02")).toBe(1);
  });

  it("うるう日を扱える", () => {
    expect(isDateString("2024-02-29")).toBe(true);
    expect(isDateString("2025-02-29")).toBe(false);
  });

  it("JSTの深夜でも日付が変わらない", () => {
    const date = new Date("2026-03-01T00:30:00+09:00");
    expect(toDateString(date, "Asia/Tokyo")).toBe("2026-03-01");
    expect(toDateString(date, "UTC")).toBe("2026-02-28");
  });
});