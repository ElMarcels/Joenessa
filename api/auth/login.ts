import { database, ensureDatabase } from "../_lib/database.js";
import { handleError, readBody, requireMethod, requireSameOrigin, type ApiRequest, type ApiResponse, HttpError } from "../_lib/http.js";
import { setSessionCookie } from "../_lib/security.js";
import { verifyPassword } from "../_lib/password.js";

export default async function handler(request: ApiRequest, response: ApiResponse): Promise<void> {
  if (!requireMethod(request, response, "POST")) return;
  try {
    requireSameOrigin(request);
    const body = readBody(request);
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!username || !password || password.length > 200) {
      throw new HttpError(401, "Usuario o contraseña incorrectos.");
    }

    await ensureDatabase();
    const rows = await database()`
      SELECT id, username, password_hash, is_admin, is_active
      FROM users
      WHERE username = ${username}
      LIMIT 1
    `;
    const user = rows[0];
    const valid = user ? await verifyPassword(password, String(user.password_hash)) : false;
    if (!user || !user.is_active || !valid) {
      throw new HttpError(401, "Usuario o contraseña incorrectos.");
    }

    setSessionCookie(request, response, Number(user.id));
    response.status(200).json({
      user: {
        id: Number(user.id),
        username: String(user.username),
        role: user.is_admin ? "admin" : "editor",
      },
    });
  } catch (error) {
    handleError(response, error);
  }
}