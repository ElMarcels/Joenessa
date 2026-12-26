import { database, ensureDatabase, isUniqueViolation } from "../_lib/database.js";
import { handleError, queryValue, readBody, requireMethod, requireSameOrigin, type ApiRequest, type ApiResponse, HttpError } from "../_lib/http.js";
import { requireAdmin } from "../_lib/security.js";
import { hashPassword } from "../_lib/password.js";
import { parsePassword, parseRole, parseUsername } from "../_lib/validation.js";

export default async function handler(request: ApiRequest, response: ApiResponse): Promise<void> {
  if (!requireMethod(request, response, "PATCH")) return;
  try {
    await ensureDatabase();
    requireSameOrigin(request);
    const actingUser = await requireAdmin(request);
    const id = Number(queryValue(request, "id"));
    if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(404, "No se encontró el usuario.");

    const sql = database();
    const existingRows = await sql`
      SELECT id, username, password_hash, is_admin, is_active
      FROM users WHERE id = ${id} LIMIT 1
    `;
    const existing = existingRows[0];
    if (!existing) throw new HttpError(404, "No se encontró el usuario.");

    const body = readBody(request);
    const username = body.username === undefined ? String(existing.username) : parseUsername(body.username);
    const isAdmin = body.role === undefined ? Boolean(existing.is_admin) : parseRole(body.role);
    const isActive = body.isActive === undefined
      ? Boolean(existing.is_active)
      : typeof body.isActive === "boolean"
        ? body.isActive
        : (() => { throw new HttpError(400, "El estado de la cuenta no es válido."); })();
    const ownerUsername = process.env.OWNER_USERNAME?.trim() || "joenessa-owner";
    if (
      existing.username === ownerUsername &&
      (username !== ownerUsername || !isAdmin || !isActive)
    ) {
      throw new HttpError(400, "No se puede cambiar el usuario o el rol del propietario principal.");
    }
    if (Number(existing.id) === actingUser.id && (!isAdmin || !isActive)) {
      throw new HttpError(400, "No puedes desactivar ni quitarte el rol de administrador.");
    }

    if (Boolean(existing.is_admin) && (!isAdmin || !isActive)) {
      const activeAdmins = await sql`
        SELECT COUNT(*) AS count FROM users
        WHERE is_admin = TRUE AND is_active = TRUE AND id <> ${id}
      `;
      if (Number(activeAdmins[0]?.count ?? 0) === 0) {
        throw new HttpError(400, "Debe quedar al menos un administrador activo.");
      }
    }

    let passwordHash = String(existing.password_hash);
    if (body.password !== undefined && body.password !== "") {
      passwordHash = await hashPassword(parsePassword(body.password));
    }

    try {
      const users = await sql`
        UPDATE users
        SET username = ${username}, password_hash = ${passwordHash},
          is_admin = ${isAdmin}, is_active = ${isActive}
        WHERE id = ${id}
        RETURNING id, username, is_admin AS "isAdmin", is_active AS "isActive", created_at AS "createdAt"
      `;
      response.status(200).json({ user: users[0] });
    } catch (error) {
      if (isUniqueViolation(error)) throw new HttpError(409, "Ese nombre de usuario ya existe.");
      throw error;
    }
  } catch (error) {
    handleError(response, error);
  }
}