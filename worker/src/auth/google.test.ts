import { describe, expect, it } from "vitest";
import { pkceChallenge } from "./google";

describe("pkceChallenge", () => {
  it("RFC 7636 の例と一致する", async () => {
    const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    await expect(pkceChallenge(verifier)).resolves.toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
  });

  it("base64url（+ / = を含まない）", async () => {
    const challenge = await pkceChallenge("test-verifier");
    expect(challenge).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});
