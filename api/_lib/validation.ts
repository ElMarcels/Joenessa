import { HttpError } from "./http.js";

export const PUBLICATION_KINDS = [
  "activity",
  "news",
  "opportunity",
  "resource",
] as const;

export type PublicationKind = (typeof PUBLICATION_KINDS)[number];

export interface PublicationInput {
  title: string;
  kind: PublicationKind;
  summary: string;
  body: string;
  eventDate: string | null;
  startTime: string | null;
  location: string;
  externalUrl: string;
  isPublished: boolean;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, field: string, maximum: number): string {
  if (typeof value !== "string") {
    throw new HttpError(400, `El campo ${field} es obligatorio.`);
  }
  const normalized = value.trim();
  if (!normalized || normalized.length > maximum) {
    throw new HttpError(400, `Revisa el campo ${field}.`);
  }
  return normalized;
}

export function slugify(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 180) || "publicacion"
  );
}

export function parsePublication(body: Record<string, unknown>): PublicationInput {
  const title = text(body.title, "título", 180);
  const summary = text(body.summary, "resumen", 280);
  const description = text(body.body, "descripción", 20_000);
  const kind = body.kind;
  if (typeof kind !== "string" || !PUBLICATION_KINDS.includes(kind as PublicationKind)) {
    throw new HttpError(400, "El tipo de publicación no es válido.");
  }

  const rawDate = body.eventDate;
  const eventDate = rawDate === "" || rawDate === null || rawDate === undefined
    ? null
    : text(rawDate, "fecha", 10);
  if (eventDate && (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate) || Number.isNaN(Date.parse(`${eventDate}T00:00:00Z`)) || new Date(`${eventDate}T00:00:00Z`).toISOString().slice(0, 10) !== eventDate)) {
    throw new HttpError(400, "La fecha no es válida.");
  }

  const rawTime = body.startTime;
  const startTime = rawTime === "" || rawTime === null || rawTime === undefined
    ? null
    : text(rawTime, "hora", 5);
  if (startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
    throw new HttpError(400, "La hora no es válida.");
  }

  const locationValue = body.location ?? "";
  const externalUrlValue = body.externalUrl ?? "";
  if (typeof locationValue !== "string" || locationValue.length > 180) {
    throw new HttpError(400, "Revisa el campo lugar.");
  }
  if (typeof externalUrlValue !== "string" || externalUrlValue.length > 2_000) {
    throw new HttpError(400, "Revisa el enlace externo.");
  }
  const externalUrl = externalUrlValue.trim();
  if (externalUrl) {
    try {
      const url = new URL(externalUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
    } catch {
      throw new HttpError(400, "El enlace externo debe ser una URL HTTP o HTTPS válida.");
    }
  }
  if (typeof body.isPublished !== "boolean") {
    throw new HttpError(400, "El estado de publicación no es válido.");
  }

  return {
    title,
    kind: kind as PublicationKind,
    summary,
    body: description,
    eventDate,
    startTime,
    location: locationValue.trim(),
    externalUrl,
    isPublished: body.isPublished,
  };
}

export function parseUsername(value: unknown): string {
  if (typeof value !== "string") throw new HttpError(400, "Indica un nombre de usuario.");
  const username = value.trim();
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
    throw new HttpError(400, "El usuario debe tener 3-32 caracteres (letras, números, punto, guion o guion bajo).");
  }
  return username;
}

export function parsePassword(value: unknown): string {
  if (typeof value !== "string" || value.length < 12 || value.length > 200) {
    throw new HttpError(400, "La contraseña debe tener entre 12 y 200 caracteres.");
  }
  return value;
}

export function parseRole(value: unknown): boolean {
  if (value !== "admin" && value !== "editor") {
    throw new HttpError(400, "El rol debe ser administrador o editor.");
  }
  return value === "admin";
}