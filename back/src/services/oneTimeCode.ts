import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export function createOneTimeCode() {
  return randomInt(100000, 1000000).toString();
}

export function hashOneTimeCode(scope: string, challengeId: string, code: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not defined.");
  return createHmac("sha256", secret).update(`choostek:${scope}:${challengeId}:${code}`).digest("hex");
}

export function matchesOneTimeCode(scope: string, challengeId: string, code: string, hash: string) {
  const expected = Buffer.from(hashOneTimeCode(scope, challengeId, code), "hex");
  const actual = Buffer.from(hash, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
