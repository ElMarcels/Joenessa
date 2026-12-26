import { database, ensureDatabase, isUniqueViolation } from "./_lib/database.js";
import { handleError, queryValue, readBody, requireMethod, requireSameOrigin, type ApiRequest, type ApiResponse, HttpError } from "./_lib/http.js";
import { getAuthenticatedUser, requireUser } from "./_lib/security.js";
import { parsePublication, PUBLICATION_KINDS, slugify } from "./_lib/validation.js";

export default async function handler(request: ApiRequest, response: ApiResponse): Promise<void> {
  if (!requireMethod(request, response, "GET", "POST")) return;
  try {
    await ensureDatabase();
    const sql = database();

    if (request.method === "GET") {
      const kind = queryValue(request, "kind");
      const search = queryValue(request, "q").trim().slice(0, 100);
      const managementView = queryValue(request, "manage") === "true";
      let canManageDrafts = false;
      if (managementView) canManageDrafts = Boolean(await getAuthenticatedUser(request));
      if (kind && !PUBLICATION_KINDS.includes(kind as (typeof PUBLICATION_KINDS)[number])) {
        throw new HttpError(400, "El tipo de publicación no es válido.");
      }
      const pattern = search ? `%${search}%` : "";
      const rows = await sql`
        SELECT id, title, slug, kind, summary, body,
          event_date AS "eventDate", start_time AS "startTime", location,
          external_url AS "externalUrl", is_published AS "isPublished",
          created_at AS "createdAt", updated_at AS "updatedAt"
        FROM publications
        WHERE (${canManageDrafts} OR is_published = TRUE)
          AND (${kind} = '' OR kind = ${kind})
          AND (${pattern} = '' OR title ILIKE ${pattern} OR summary ILIKE ${pattern} OR body ILIKE ${pattern} OR location ILIKE ${pattern})
        ORDER BY created_at DESC
      `;
      response.status(200).json({ publications: rows });
      return;
    }

    requireSameOrigin(request);
    const user = await requireUser(request);
    const input = parsePublication(readBody(request));
    const baseSlug = slugify(input.title);

    for (let suffix = 1; suffix <= 100; suffix += 1) {
      const slug = suffix === 1 ? baseSlug : `${baseSlug}-${suffix}`;
      try {
        const rows = await sql`
          INSERT INTO publications (
            title, slug, kind, summary, body, event_date, start_time,
            location, external_url, is_published, created_by
          )
          VALUES (
            ${input.title}, ${slug}, ${input.kind}, ${input.summary}, ${input.body},
            ${input.eventDate}, ${input.startTime}, ${input.location}, ${input.externalUrl},
            ${input.isPublished}, ${user.id}
          )
          RETURNING id, title, slug, kind, summary, body,
            event_date AS "eventDate", start_time AS "startTime", location,
            external_url AS "externalUrl", is_published AS "isPublished",
            created_at AS "createdAt", updated_at AS "updatedAt"
        `;
        response.status(201).json({ publication: rows[0] });
        return;
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        if (suffix === 100) throw new HttpError(409, "No se pudo generar una dirección única para esta publicación.");
      }
    }
  } catch (error) {
    handleError(response, error);
  }
}