import { clearSessionCookie } from "../_lib/security.js";
import { handleError, requireMethod, requireSameOrigin, type ApiRequest, type ApiResponse } from "../_lib/http.js";

export default async function handler(request: ApiRequest, response: ApiResponse): Promise<void> {
  if (!requireMethod(request, response, "POST")) return;
  try {
    requireSameOrigin(request);
    clearSessionCookie(request, response);
    response.status(200).json({ ok: true });
  } catch (error) {
    handleError(response, error);
  }
}