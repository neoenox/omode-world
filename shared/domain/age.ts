/**
 * 年齢計算。展示物の「制作・発生日」は YYYY-MM-DD の日付文字列として保持し、
 * タイムゾーン変換を一切行わない（§8 冒頭）。
 */

export interface AgeParts {
  years: number;
  months: number;
  totalMonths: number;
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateString(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function parseDateString(value: string): { year: number; month: number; day: number } {
  const match = DATE_PATTERN.exec(value);
  if (!match || !isDateString(value)) {
    throw new Error(`日付の形式が不正です: ${value}`);
  }
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function ageInDays(birthDate: string, eventDate: string): number {
  const birth = parseDateString(birthDate);
  const event = parseDateString(eventDate);
  const birthUtc = Date.UTC(birth.year, birth.month - 1, birth.day);
  const eventUtc = Date.UTC(event.year, event.month - 1, event.day);
  return Math.floor((eventUtc - birthUtc) / 86_400_000);
}

/**
 * 満年齢と月。誕生日前なら1ヶ月引く。
 * 生まれる前の日付が指定された場合は 0 ヶ月として扱う（負の年齢を表示しない）。
 */
export function ageParts(birthDate: string, eventDate: string): AgeParts {
  const birth = parseDateString(birthDate);
  const event = parseDateString(eventDate);

  let totalMonths = (event.year - birth.year) * 12 + (event.month - birth.month);
  if (event.day < birth.day) totalMonths -= 1;
  if (totalMonths < 0) totalMonths = 0;

  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    totalMonths,
  };
}

export function formatAge(parts: AgeParts): string {
  if (parts.totalMonths < 12) return `${parts.totalMonths}ヶ月`;
  return parts.months === 0 ? `${parts.years}歳` : `${parts.years}歳${parts.months}ヶ月`;
}

export function formatAgeFromDates(birthDate: string, eventDate: string): string {
  return formatAge(ageParts(birthDate, eventDate));
}

/**
 * Date を指定タイムゾーンの YYYY-MM-DD にする。
 * 「今日」の初期値やサーバーの受信日時に使う。日付そのものは保存時に変換しない。
 */
export function toDateString(date: Date, timeZone = "Asia/Tokyo"): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}