import { randomBytes, timingSafeEqual } from "node:crypto";

export function generateToken(): string {
  return randomBytes(32).toString("hex");
}

export function validateToken(token: string, expected: string): boolean {
  if (token.length !== expected.length) {
    return false;
  }

  const a = Buffer.from(token);
  const b = Buffer.from(expected);

  return timingSafeEqual(a, b);
}

export const serverToken = generateToken();
