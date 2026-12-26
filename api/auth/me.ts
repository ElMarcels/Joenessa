import { ensureDatabase } from "../_lib/database.js";
import { handleError, requireMethod, type ApiRequest, type ApiResponse, HttpError } from "../_lib/http.js";
import { getAuthenticatedUser, publicUser } from "../_lib/security.js";

export default async function handler(request: ApiRequest, response: ApiResponse): Promise<void> {
  if (!requireMethod(request, response, "GET")) return;
  try {
    await ensureDatabase();
    const user = await getAuthenticatedUser(request);
    if (!user) throw new HttpError(401, "Inicia sesión para continuar.");
    response.status(200).json({ user: publicUser(user) });
  } catch (error) {
    handleError(response, error);
  }
}