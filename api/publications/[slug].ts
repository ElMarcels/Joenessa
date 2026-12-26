import { database, ensureDatabase } from "../_lib/database.js";
import { handleError, queryValue, readBody, requireMethod, requireSameOrigin, type ApiRequest, type ApiResponse, HttpError } from "../_lib/http.js";
import { requireUser } from "../_lib/security.js";
import { parsePublication } from "../_lib/validation.js";

export default async function handler(request: ApiRequest, response: ApiResponse): Promise<void> {
  if (!requireMethod(request, response, "GET", "PATCH", "DELETE")) return;
  try {
    await ensureDatabase();
    const slug = queryValue(request, "slug");
    if (!slug || slug.length > 220) throw new HttpError(404, "No se encontró la publicación.");
    const sql = database();

    if (request.method === "GET") {
      const rows = await sql`
        SELECT id, title, slug, kind, summary, body,
          event_date AS "eventDate", start_time AS "startTime", location,
          external_url AS "externalUrl", is_published AS "isPublished",
          created_at AS "createdAt", updated_at AS "updatedAt"
        FROM publications
        WHERE slug = ${slug} AND is_published = TRUE
        LIMIT 1
      `;
      if (!rows[0]) throw new HttpError(404, "No se encontró la publicación.");
      response.status(200).json({ publication: rows[0] });
      return;
    }

    requireSameOrigin(request);
    await requireUser(request);
    if (request.method === "DELETE") {
      const rows = await sql`
        DELETE FROM publications WHERE slug = ${slug} RETURNING id
      `;
      if (!rows[0]) throw new HttpError(404, "No se encontró la publicación.");
      response.status(200).json({ ok: true });
      return;
    }

    const input = parsePublication(readBody(request));
    const rows = await sql`
      UPDATE publications
      SET title = ${input.title}, kind = ${input.kind}, summary = ${input.summary},
        body = ${input.body}, event_date = ${input.eventDate}, start_time = ${input.startTime},
        location = ${input.location}, external_url = ${input.externalUrl},
        is_published = ${input.isPublished}, updated_at = NOW()
      WHERE slug = ${slug}
      RETURNING id, title, slug, kind, summary, body,
        event_date AS "eventDate", start_time AS "startTime", location,
        external_url AS "externalUrl", is_published AS "isPublished",
        created_at AS "createdAt", updated_at AS "updatedAt"
    `;
    if (!rows[0]) throw new HttpError(404, "No se encontró la publicación.");
    response.status(200).json({ publication: rows[0] });
  } catch (error) {
    handleError(response, error);
  }
}