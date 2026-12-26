import { database, ensureDatabase, isUniqueViolation } from "./_lib/database.js";
import { handleError, readBody, requireMethod, requireSameOrigin, type ApiRequest, type ApiResponse, HttpError } from "./_lib/http.js";
import { requireAdmin } from "./_lib/security.js";
import { hashPassword } from "./_lib/password.js";
import { parsePassword, parseRole, parseUsername } from "./_lib/validation.js";

export default async function handler(request: ApiRequest, response: ApiResponse): Promise<void> {
  if (!requireMethod(request, response, "GET", "POST")) return;
  try {
    await ensureDatabase();
    const sql = database();
    if (request.method === "GET") {
      await requireAdmin(request);
      const users = await sql`
        SELECT id, username, is_admin AS "isAdmin", is_active AS "isActive", created_at AS "createdAt"
        FROM users ORDER BY username
      `;
      response.status(200).json({ users });
      return;
    }

    requireSameOrigin(request);
    await requireAdmin(request);
    const body = readBody(request);
    const username = parseUsername(body.username);
    const password = parsePassword(body.password);
    const isAdmin = parseRole(body.role);
    const passwordHash = await hashPassword(password);
    try {
      const users = await sql`
        INSERT INTO users (username, password_hash, is_admin, is_active)
        VALUES (${username}, ${passwordHash}, ${isAdmin}, TRUE)
        RETURNING id, username, is_admin AS "isAdmin", is_active AS "isActive", created_at AS "createdAt"
      `;
      response.status(201).json({ user: users[0] });
    } catch (error) {
      if (isUniqueViolation(error)) throw new HttpError(409, "Ese nombre de usuario ya existe.");
      throw error;
    }
  } catch (error) {
    handleError(response, error);
  }
}