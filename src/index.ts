interface Publication {
  id: number;
  title: string;
  slug: string;
  kind: string;
  summary: string;
  body: string;
  eventDate: string | null;
  startTime: string | null;
  location: string;
  externalUrl: string;
  isPublished: boolean;
}

const labels: Record<string, string> = {
  activity: "Actividad",
  news: "Novedad",
  opportunity: "Oportunidad",
  resource: "Recurso",
};

const app = document.querySelector<HTMLElement>("#app");

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

function dateLabel(date: string | null, time: string | null, long = false): string {
  if (!date) return "";
  const parsed = new Date(`${date.slice(0, 10)}T12:00:00`);
  const options: Intl.DateTimeFormatOptions = long
    ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
    : { day: "numeric", month: "short", year: "numeric" };
  const label = new Intl.DateTimeFormat("es-ES", options).format(parsed);
  const formattedTime = time ? time.slice(0, 5) : "";
  return `${label}${formattedTime ? ` · ${formattedTime}` : ""}`;
}

function shell(content: string): string {
  return `
    <header class="site-header">
      <a class="brand" href="/" aria-label="Agenda Jove, inicio">
        <span class="brand-mark">J</span>
        <span>Fòrum dera <strong>Joenessa</strong><small>AGENDA JOVE · ARAN</small></span>
      </a>
      <nav class="header-nav" aria-label="Navegación principal">
        <a href="/#agenda">Agenda</a>
        <a href="/#about">El Fòrum</a>
      </nav>
      <a class="header-link" href="/#agenda">Encuentra tu plan <span aria-hidden="true">↗</span></a>
    </header>
    <main>${content}</main>
    <footer class="site-footer">
      <a class="brand footer-brand" href="/"><span class="brand-mark">J</span><span>Fòrum dera <strong>Joenessa</strong><small>AGENDA JOVE · ARAN</small></span></a>
      <p>Un espai entà trobar, proposar e compartir.</p>
      <a class="footer-management" href="/gestio/">Gestión</a>
      <span>© Fòrum dera Joenessa · Val d'Aran</span>
    </footer>`;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  const body = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok) throw new Error(body?.error || "No se pudo cargar la información.");
  if (!body) throw new Error("El servidor devolvió una respuesta vacía. Inténtalo de nuevo.");
  return body;
}

function renderCard(publication: Publication): string {
  const detailUrl = `/publicacio/${encodeURIComponent(publication.slug)}/`;
  const date = dateLabel(publication.eventDate, publication.startTime);
  return `
    <article class="publication-card card-${escapeHtml(publication.kind)}">
      <div class="card-top"><span class="tag">${escapeHtml(labels[publication.kind] ?? publication.kind)}</span><span class="card-arrow" aria-hidden="true">↗</span></div>
      <h3><a href="${detailUrl}">${escapeHtml(publication.title)}</a></h3>
      <p class="card-summary">${escapeHtml(publication.summary)}</p>
      <div class="card-meta">
        ${date ? `<span>◷ ${escapeHtml(date)}</span>` : ""}
        ${publication.location ? `<span>⌖ ${escapeHtml(publication.location)}</span>` : ""}
      </div>
      <a class="text-link" href="${detailUrl}">Ver detalles <span aria-hidden="true">→</span></a>
    </article>`;
}

function agendaContent(publications: Publication[], search: string, selectedKind: string): string {
  const cards = publications.map(renderCard).join("");
  return `
    <section class="hero">
      <div class="hero-copy">
        <p class="eyebrow"><span class="eyebrow-dot"></span> FÒRUM DERA JOENESSA <span class="eyebrow-divider">/</span> VAL D'ARAN</p>
        <h1>El valle tiene<br><em>plan para ti.</em></h1>
        <p class="hero-intro">Actividades, oportunidades y buenas ideas para vivir el valle a tu manera. Encuentra algo que te mueva y ven a formar parte.</p>
        <div class="hero-actions">
          <a class="button button-light" href="#agenda">Descubrir la agenda <span aria-hidden="true">↘</span></a>
          <span class="hero-action-note">Hecha para jóvenes<br>del Val d'Aran</span>
        </div>
      </div>
      <div class="hero-art" role="img" aria-label="Ilustración de las montañas del Val d'Aran">
        <div class="landscape-sun"></div>
        <div class="landscape-ridge ridge-back"></div>
        <div class="landscape-ridge ridge-middle"></div>
        <div class="landscape-ridge ridge-front"></div>
        <span class="landscape-star">✳</span>
        <div class="landscape-card"><span>UN VALLE</span><strong>muchas formas<br>de encontrarnos.</strong><i>FÒRUM DERA JOENESSA</i></div>
        <span class="landscape-caption">LOCAL · ABIERTO · TUYO</span>
      </div>
    </section>
    <section class="agenda-section" id="agenda">
      <div class="section-heading">
        <div><p class="eyebrow eyebrow-dark">01 <span>/</span> COSAS QUE PASAN</p><h2>¿Qué te apetece? <span>↘</span></h2></div>
        <p class="section-intro">Planes, oportunidades y recursos de aquí. Explora lo que hay y guarda sitio para lo que viene.</p>
      </div>
      <form class="filters" method="get" action="/#agenda">
        <label class="search-box"><span class="visually-hidden">Buscar publicaciones</span><span aria-hidden="true">⌕</span><input type="search" name="q" value="${escapeHtml(search)}" placeholder="Busca por actividad, tema o pueblo"></label>
        <label class="visually-hidden" for="kind-filter">Filtrar por tipo</label>
        <select id="kind-filter" name="tipus">
          <option value="">Todo lo publicado</option>
          <option value="activity" ${selectedKind === "activity" ? "selected" : ""}>Actividad</option>
          <option value="news" ${selectedKind === "news" ? "selected" : ""}>Novedad</option>
          <option value="opportunity" ${selectedKind === "opportunity" ? "selected" : ""}>Oportunidad</option>
          <option value="resource" ${selectedKind === "resource" ? "selected" : ""}>Recurso</option>
        </select>
        <button class="button button-dark" type="submit">Buscar <span aria-hidden="true">↗</span></button>
      </form>
      ${publications.length
        ? `<p class="result-count">${publications.length} ${publications.length === 1 ? "publicación" : "publicaciones"} <span>·</span> Para descubrir en el valle</p><div class="card-grid">${cards}</div>`
        : `<div class="empty-state"><span class="empty-icon">✳</span><p class="eyebrow eyebrow-dark">EL VALLE ESTÁ COGIENDO IMPULSO</p><h3>Aún no hay publicaciones</h3><p>En cuanto haya nuevos planes, oportunidades o recursos, los encontrarás aquí. Vuelve pronto.</p></div>`}
    </section>
    <section class="invite" id="about">
      <div><p class="eyebrow">02 <span>/</span> EL FÒRUM ERES TÚ</p><h2>El valle también<br>se mueve <em>contigo.</em></h2></div>
      <div class="invite-copy"><p>El Fòrum dera Joenessa conecta a jóvenes, ideas y oportunidades de todo el Val d'Aran. Esta agenda es un punto de encuentro: descubre, participa y haz que pasen cosas.</p><a href="#agenda" class="invite-link">Explora lo que hay <span aria-hidden="true">↗</span></a></div>
    </section>`;
}

async function renderAgenda(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const search = params.get("q") ?? "";
  const selectedKind = params.get("tipus") ?? "";
  const apiParams = new URLSearchParams();
  if (search) apiParams.set("q", search);
  if (selectedKind) apiParams.set("kind", selectedKind);
  const query = apiParams.size ? `?${apiParams}` : "";
  const result = await getJson<{ publications: Publication[] }>(`/api/publications${query}`);
  document.title = "Agenda Jove · Actividades y recursos del Valle de Arán";
  if (app) app.innerHTML = shell(agendaContent(result.publications, search, selectedKind));
}

async function renderDetail(slug: string): Promise<void> {
  const result = await getJson<{ publication: Publication }>(`/api/publications/${encodeURIComponent(slug)}`);
  const publication = result.publication;
  document.title = `${publication.title} · Agenda Jove`;
  const date = dateLabel(publication.eventDate, publication.startTime, true);
  const paragraphs = publication.body
    .split(/\n\s*\n/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const content = `
    <article class="detail-page">
      <a class="back-link" href="/#agenda">← Volver a la agenda</a>
      <p class="eyebrow eyebrow-dark">${escapeHtml(labels[publication.kind] ?? publication.kind).toUpperCase()} · FÒRUM DERA JOENESSA</p>
      <h1>${escapeHtml(publication.title)}</h1>
      <p class="detail-summary">${escapeHtml(publication.summary)}</p>
      <div class="detail-meta">
        ${date ? `<span>◷ ${escapeHtml(date)}</span>` : ""}
        ${publication.location ? `<span>⌖ ${escapeHtml(publication.location)}</span>` : ""}
      </div>
      <div class="detail-body">${paragraphs}</div>
      ${publication.externalUrl ? `<a class="button button-dark" href="${escapeHtml(publication.externalUrl)}" target="_blank" rel="noopener noreferrer">Más información <span aria-hidden="true">↗</span></a>` : ""}
    </article>`;
  if (app) app.innerHTML = shell(content);
}

async function main(): Promise<void> {
  if (!app) return;
  const match = window.location.pathname.match(/^\/publicacio\/([^/]+)\/?$/);
  try {
    if (match) await renderDetail(decodeURIComponent(match[1]));
    else await renderAgenda();
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo cargar la página.";
    app.innerHTML = shell(`<section class="service-error"><p class="eyebrow eyebrow-dark">ESTAMOS EN ELLO</p><div class="service-error-mark" aria-hidden="true">!</div><h1>La agenda no ha podido conectar.</h1><p class="service-error-intro">La web está disponible, pero ahora mismo no consigue cargar las publicaciones.</p><p class="service-error-detail">${escapeHtml(message)}</p><button class="button button-dark" id="retry-agenda" type="button">Volver a intentarlo <span aria-hidden="true">↻</span></button><p class="service-error-help">Si el problema continúa, el equipo que administra la web debe revisar la conexión de Neon y los Runtime Logs de Vercel.</p></section>`);
    document.querySelector<HTMLButtonElement>("#retry-agenda")?.addEventListener("click", () => {
      const button = document.querySelector<HTMLButtonElement>("#retry-agenda");
      if (button) {
        button.disabled = true;
        button.textContent = "Comprobando…";
      }
      void main();
    });
  }
}

void main();

export {};