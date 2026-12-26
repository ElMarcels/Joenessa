import { createHmac, timingSafeEqual } from "node:crypto";
import { database, ensureDatabase } from "./database.js";
import { HttpError, type ApiRequest, type ApiResponse } from "./http.js";

const COOKIE_NAME = "joenessa_session";
const SESSION_SECONDS = 8 * 60 * 60;

export interface AuthenticatedUser {
  id: number;
  username: string;
  isAdmin: boolean;
}

interface SessionPayload {
  userId: number;
  expiresAt: number;
}

function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET ?? "";
  if (secret.length < 32) throw new Error("Falta configurar un SESSION_SECRET válido.");
  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

function cookieValue(request: ApiRequest): string | undefined {
  const header = request.headers.cookie;
  const cookieHeader = Array.isArray(header) ? header[0] : header;
  return cookieHeader
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1);
}

function isValidSignature(value: string, signature: string): boolean {
  const expected = Buffer.from(sign(value));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function cookieOptions(request: ApiRequest, maxAge: number): string {
  const proto = request.headers["x-forwarded-proto"];
  const forwardedProto = Array.isArray(proto) ? proto[0] : proto;
  const secure = process.env.NODE_ENV === "production" || forwardedProto === "https";
  return `Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

export function setSessionCookie(
  request: ApiRequest,
  response: ApiResponse,
  userId: number,
): void {
  const payload: SessionPayload = {
    userId,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  response.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encoded}.${sign(encoded)}; ${cookieOptions(request, SESSION_SECONDS)}`,
  );
}

export function clearSessionCookie(request: ApiRequest, response: ApiResponse): void {
  response.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=; ${cookieOptions(request, 0)}`,
  );
}

export async function getAuthenticatedUser(
  request: ApiRequest,
): Promise<AuthenticatedUser | null> {
  const token = cookieValue(request);
  if (!token) return null;

  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const encoded = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  try {
    if (!isValidSignature(encoded, signature)) return null;
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (
      !Number.isSafeInteger(payload.userId) ||
      payload.userId <= 0 ||
      !Number.isSafeInteger(payload.expiresAt) ||
      payload.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    await ensureDatabase();
    const rows = await database()`
      SELECT id, username, is_admin, is_active
      FROM users
      WHERE id = ${payload.userId}
      LIMIT 1
    `;
    const user = rows[0];
    if (!user || !user.is_active) return null;
    return {
      id: Number(user.id),
      username: String(user.username),
      isAdmin: Boolean(user.is_admin),
    };
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export async function requireUser(request: ApiRequest): Promise<AuthenticatedUser> {
  const user = await getAuthenticatedUser(request);
  if (!user) throw new HttpError(401, "Inicia sesión para continuar.");
  return user;
}

export async function requireAdmin(request: ApiRequest): Promise<AuthenticatedUser> {
  const user = await requireUser(request);
  if (!user.isAdmin) throw new HttpError(403, "No tienes permisos para gestionar usuarios.");
  return user;
}

export function publicUser(user: AuthenticatedUser) {
  return {
    id: user.id,
    username: user.username,
    role: user.isAdmin ? "admin" : "editor",
  };
}