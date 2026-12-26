import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { hashPassword } from "./password.js";
import { HttpError } from "./http.js";

let sqlClient: NeonQueryFunction<false, false> | undefined;
let initialization: Promise<void> | undefined;

export function database() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Falta configurar DATABASE_URL.");
  sqlClient ??= neon<false, false>(connectionString);
  return sqlClient;
}

function validateConfiguration(): { username: string; password: string } {
  const username = process.env.OWNER_USERNAME?.trim() || "joenessa-owner";
  const password = process.env.OWNER_PASSWORD ?? "";
  const sessionSecret = process.env.SESSION_SECRET ?? "";

  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
    throw new Error("OWNER_USERNAME debe tener entre 3 y 32 caracteres válidos.");
  }
  if (password.length < 12) {
    throw new Error("OWNER_PASSWORD debe tener al menos 12 caracteres.");
  }
  if (sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET debe tener al menos 32 caracteres.");
  }
  return { username, password };
}

async function initializeDatabase(): Promise<void> {
  const { username, password } = validateConfiguration();
  const sql = database();

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      username VARCHAR(32) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_admin BOOLEAN NOT NULL DEFAULT FALSE,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS publications (
      id BIGSERIAL PRIMARY KEY,
      title VARCHAR(180) NOT NULL,
      slug VARCHAR(220) NOT NULL UNIQUE,
      kind VARCHAR(20) NOT NULL CHECK (kind IN ('activity', 'news', 'opportunity', 'resource')),
      summary VARCHAR(280) NOT NULL,
      body TEXT NOT NULL,
      event_date DATE,
      start_time TIME,
      location VARCHAR(180) NOT NULL DEFAULT '',
      external_url TEXT NOT NULL DEFAULT '',
      is_published BOOLEAN NOT NULL DEFAULT FALSE,
      created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  const existing = await sql`SELECT id FROM users WHERE username = ${username} LIMIT 1`;
  if (existing.length === 0) {
    const passwordHash = await hashPassword(password);
    await sql`
      INSERT INTO users (username, password_hash, is_admin, is_active)
      VALUES (${username}, ${passwordHash}, TRUE, TRUE)
      ON CONFLICT (username) DO NOTHING
    `;
  }
}

export async function ensureDatabase(): Promise<void> {
  initialization ??= initializeDatabase();
  try {
    await initialization;
  } catch (error) {
    initialization = undefined;
    throw error;
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export function requireAdminDatabaseRole(isAdmin: boolean): void {
  if (!isAdmin) throw new HttpError(403, "No tienes permisos para gestionar usuarios.");
}