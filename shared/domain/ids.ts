const ENCODING = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** ULID。時刻順にソートでき、クライアント生成の主キーとして使う。 */
export function ulid(now: number = Date.now()): string {
  let time = "";
  let rest = now;
  for (let index = 0; index < 10; index += 1) {
    time = ENCODING[rest % 32] + time;
    rest = Math.floor(rest / 32);
  }

  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);

  let accumulator = 0;
  let bits = 0;
  let random = "";
  for (const byte of bytes) {
    accumulator = (accumulator << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      random += ENCODING[(accumulator >>> bits) & 31];
    }
  }

  return (time + random).slice(0, 26);
}