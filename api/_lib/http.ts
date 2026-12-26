export interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  query: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ApiResponse {
  status(code: number): this;
  json(body: unknown): this;
  end(): this;
  setHeader(name: string, value: string | string[]): this;
}

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function queryValue(
  request: ApiRequest,
  name: string,
): string {
  const value = request.query[name];
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export function readBody(request: ApiRequest): Record<string, unknown> {
  const body = request.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "El cuerpo de la solicitud no es válido.");
  }
  return body as Record<string, unknown>;
}

export function requireMethod(
  request: ApiRequest,
  response: ApiResponse,
  ...allowed: string[]
): boolean {
  if (allowed.includes(request.method ?? "")) return true;
  response.setHeader("Allow", allowed.join(", "));
  response.status(405).json({ error: "Método no permitido." });
  return false;
}

export function requireSameOrigin(request: ApiRequest): void {
  const originHeader = request.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  const hostHeader = request.headers["x-forwarded-host"] ?? request.headers.host;
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;

  if (!origin || !host) {
    throw new HttpError(403, "No se pudo validar el origen de la solicitud.");
  }

  try {
    if (new URL(origin).host !== host.split(",")[0].trim()) {
      throw new HttpError(403, "Origen de solicitud no permitido.");
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(403, "Origen de solicitud no válido.");
  }
}

export function publicErrorMessage(error: unknown): string {
  const details = error instanceof Error ? error.message : "";
  const configurationErrors: Record<string, string> = {
    "Falta configurar DATABASE_URL.": "Falta configurar DATABASE_URL en las variables de entorno de Vercel.",
    "OWNER_USERNAME debe tener entre 3 y 32 caracteres válidos.": "Revisa OWNER_USERNAME en las variables de entorno de Vercel.",
    "OWNER_PASSWORD debe tener al menos 12 caracteres.": "Falta configurar OWNER_PASSWORD en las variables de entorno de Vercel.",
    "SESSION_SECRET debe tener al menos 32 caracteres.": "Falta configurar SESSION_SECRET en las variables de entorno de Vercel.",
  };
  return configurationErrors[details] ?? "No se pudo consultar la agenda. Comprueba la conexión a Neon y, si continúa, revisa los Runtime Logs de Vercel.";
}

export function handleError(response: ApiResponse, error: unknown): void {
  if (error instanceof HttpError) {
    response.status(error.statusCode).json({ error: error.message });
    return;
  }
  console.error("Error interno de la API", error);
  response.status(503).json({ error: publicErrorMessage(error) });
}