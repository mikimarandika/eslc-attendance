import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "eslc_admin_session";
const SESSION_SECONDS = 60 * 60 * 8;

function sign(value: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET wajib diisi dengan minimal 32 karakter.");
  }
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function createSessionValue(): string {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = String(expiresAt);
  return `${payload}.${sign(payload)}`;
}

export function verifySessionValue(value?: string): boolean {
  if (!value) return false;
  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra !== undefined || !/^\d+$/.test(payload)) return false;
  if (Number(payload) <= Math.floor(Date.now() / 1000)) return false;
  try {
    const expected = Buffer.from(sign(payload), "hex");
    const actual = Buffer.from(signature, "hex");
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function isAdminRequest(request: Request & { cookies?: { get(name: string): { value: string } | undefined } }): boolean {
  return verifySessionValue(request.cookies?.get(COOKIE_NAME)?.value);
}

export const sessionCookieName = COOKIE_NAME;
export const sessionMaxAge = SESSION_SECONDS;
