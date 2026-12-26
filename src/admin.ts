interface AdminUser {
  id: number;
  username: string;
  role: "admin" | "editor";
}

interface ManagedPublication {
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

interface ManagedUser {
  id: number;
  username: string;
  isAdmin: boolean;
  isActive: boolean;
}

const labels: Record<string, string> = {
  activity: "Actividad",
  news: "Novedad",
  opportunity: "Oportunidad",
  resource: "Recurso",
};

const root = document.querySelector<HTMLElement>("#admin-app");
let currentUser: AdminUser | null = null;
let publications: ManagedPublication[] = [];

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

async function api<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const body = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(body.error || "No se pudo completar la operación.");
  return body;
}

function showMessage(message: string, type = "success"): void {
  const node = document.querySelector<HTMLElement>("#notice");
  if (!node) return;
  node.textContent = message;
  node.className = `notice notice-${type}`;
  node.hidden = false;
  window.setTimeout(() => { node.hidden = true; }, 5000);
}

function renderLogin(message = ""): void {
  if (!root) return;
  root.innerHTML = `
    <main class="login-wrap">
      <a class="brand login-brand" href="/"><span class="brand-mark">J</span><span>Fòrum dera <strong>Joenessa</strong><small>GESTIÓ</small></span></a>
      <section class="login-card">
        <p class="eyebrow eyebrow-dark">ÀREA PRIVADA</p>
        <h1>Entra en gestión</h1>
        <p class="muted">Accede para publicar y mantener la agenda al día.</p>
        ${message ? `<p class="form-error">${escapeHtml(message)}</p>` : ""}
        <form id="login-form" class="stack-form">
          <label>Usuario<input name="username" autocomplete="username" required maxlength="32"></label>
          <label>Contraseña<input name="password" type="password" autocomplete="current-password" required></label>
          <button class="button button-dark" type="submit">Entrar <span aria-hidden="true">→</span></button>
        </form>
        <a class="back-link" href="/">← Volver a la agenda</a>
      </section>
    </main>`;
  document.querySelector<HTMLFormElement>("#login-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    try {
      await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: data.get("username"), password: data.get("password") }),
      });
      await startPanel();
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo iniciar sesión.";
      renderLogin(message);
    }
  });
}

function publicationForm(publication?: ManagedPublication): string {
  const item = publication;
  return `
    <section class="admin-card editor-card">
      <div class="admin-card-heading"><div><p class="eyebrow eyebrow-dark">${item ? "EDITAR CONTENIDO" : "NUEVA PUBLICACIÓN"}</p><h2>${item ? "Actualiza los detalles" : "Añade algo a la agenda"}</h2></div><button class="button button-outline" id="cancel-edit" type="button">Cancelar</button></div>
      <form id="publication-form" class="editor-form">
        <label>Título<input name="title" maxlength="180" required value="${escapeHtml(item?.title)}"></label>
        <label>Tipo<select name="kind" required>
          ${Object.entries(labels).map(([value, label]) => `<option value="${value}" ${item?.kind === value ? "selected" : ""}>${label}</option>`).join("")}
        </select></label>
        <label class="field-wide">Resumen<input name="summary" maxlength="280" required value="${escapeHtml(item?.summary)}"></label>
        <label class="field-wide">Descripción<textarea name="body" rows="7" required>${escapeHtml(item?.body)}</textarea></label>
        <label>Fecha<input name="eventDate" type="date" value="${escapeHtml(item?.eventDate?.slice(0, 10))}"></label>
        <label>Hora<input name="startTime" type="time" value="${escapeHtml(item?.startTime?.slice(0, 5))}"></label>
        <label>Lugar<input name="location" maxlength="180" value="${escapeHtml(item?.location)}"></label>
        <label>Enlace externo<input name="externalUrl" type="url" placeholder="https://…" value="${escapeHtml(item?.externalUrl)}"></label>
        <label class="checkbox-label field-wide"><input name="isPublished" type="checkbox" ${item?.isPublished ? "checked" : ""}> Publicar ahora (si no, se guarda como borrador)</label>
        <div class="form-actions field-wide"><button class="button button-dark" type="submit">${item ? "Guardar cambios" : "Crear publicación"} <span aria-hidden="true">→</span></button></div>
      </form>
    </section>`;
}

function publicationRow(item: ManagedPublication): string {
  return `
    <article class="managed-item">
      <div class="managed-item-copy"><span class="tag">${escapeHtml(labels[item.kind] ?? item.kind)}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.summary)}</p></div>
      <span class="status ${item.isPublished ? "status-live" : "status-draft"}">${item.isPublished ? "Publicada" : "Borrador"}</span>
      <div class="managed-actions"><button class="small-button edit-publication" data-slug="${escapeHtml(item.slug)}">Editar</button><button class="small-button danger-button delete-publication" data-slug="${escapeHtml(item.slug)}">Borrar</button></div>
    </article>`;
}

function renderPublications(): void {
  const section = document.querySelector<HTMLElement>("#publications-section");
  if (!section) return;
  section.innerHTML = `
    <div class="admin-section-heading"><div><p class="eyebrow eyebrow-dark">CONTENIDO</p><h1>Publicaciones</h1></div><button class="button button-dark" id="new-publication">Nueva publicación <span aria-hidden="true">＋</span></button></div>
    <div id="publication-editor"></div>
    <div class="managed-list">${publications.length ? publications.map(publicationRow).join("") : `<div class="empty-state"><h3>Aún no hay publicaciones</h3><p>Crea la primera para empezar a llenar la agenda.</p></div>`}</div>`;

  document.querySelector<HTMLButtonElement>("#new-publication")?.addEventListener("click", () => {
    showPublicationForm();
    document.querySelector("#publication-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.querySelectorAll<HTMLButtonElement>(".edit-publication").forEach((button) => {
    button.addEventListener("click", () => {
      const item = publications.find((publication) => publication.slug === button.dataset.slug);
      if (item) showPublicationForm(item);
    });
  });
  document.querySelectorAll<HTMLButtonElement>(".delete-publication").forEach((button) => {
    button.addEventListener("click", async () => {
      const item = publications.find((publication) => publication.slug === button.dataset.slug);
      if (!item || !window.confirm(`¿Borrar «${item.title}»? Esta acción no se puede deshacer.`)) return;
      try {
        await api(`/api/publications/${encodeURIComponent(item.slug)}`, { method: "DELETE" });
        showMessage("Publicación borrada.");
        await refreshPublications();
      } catch (error) {
        showMessage(error instanceof Error ? error.message : "No se pudo borrar.", "error");
      }
    });
  });
}

function showPublicationForm(item?: ManagedPublication): void {
  const editor = document.querySelector<HTMLElement>("#publication-editor");
  if (!editor) return;
  editor.innerHTML = publicationForm(item);
  document.querySelector<HTMLButtonElement>("#cancel-edit")?.addEventListener("click", () => { editor.innerHTML = ""; });
  document.querySelector<HTMLFormElement>("#publication-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    const body = {
      title: data.get("title"),
      kind: data.get("kind"),
      summary: data.get("summary"),
      body: data.get("body"),
      eventDate: data.get("eventDate"),
      startTime: data.get("startTime"),
      location: data.get("location"),
      externalUrl: data.get("externalUrl"),
      isPublished: data.has("isPublished"),
    };
    try {
      if (item) {
        await api(`/api/publications/${encodeURIComponent(item.slug)}`, { method: "PATCH", body: JSON.stringify(body) });
        showMessage("Cambios guardados.");
      } else {
        await api("/api/publications", { method: "POST", body: JSON.stringify(body) });
        showMessage("Publicación creada.");
      }
      editor.innerHTML = "";
      await refreshPublications();
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "No se pudo guardar.", "error");
    }
  });
}

function renderUserRow(user: ManagedUser): string {
  return `
    <article class="managed-item user-item">
      <div class="managed-item-copy"><h3>${escapeHtml(user.username)}</h3><p>${user.isAdmin ? "Administrador" : "Editor"} · ${user.isActive ? "Cuenta activa" : "Cuenta desactivada"}</p></div>
      <span class="status ${user.isActive ? "status-live" : "status-draft"}">${user.isActive ? "Activo" : "Inactivo"}</span>
      <div class="managed-actions"><button class="small-button user-toggle" data-id="${user.id}" data-active="${user.isActive}">${user.isActive ? "Desactivar" : "Activar"}</button><button class="small-button user-password" data-id="${user.id}">Cambiar contraseña</button></div>
    </article>`;
}

async function renderUsers(): Promise<void> {
  const section = document.querySelector<HTMLElement>("#users-section");
  if (!section) return;
  const result = await api<{ users: ManagedUser[] }>("/api/users");
  section.innerHTML = `
    <div class="admin-section-heading"><div><p class="eyebrow eyebrow-dark">ACCESOS</p><h1>Usuarios</h1></div></div>
    <section class="admin-card user-create-card">
      <p class="eyebrow eyebrow-dark">NUEVA CUENTA</p><h2>Añadir a alguien al equipo</h2>
      <form id="user-form" class="user-form">
        <label>Nombre de usuario<input name="username" minlength="3" maxlength="32" required></label>
        <label>Contraseña inicial<input name="password" type="password" minlength="12" autocomplete="new-password" required></label>
        <label>Permiso<select name="role"><option value="editor">Editor · publicaciones</option><option value="admin">Administrador · también usuarios</option></select></label>
        <button class="button button-dark" type="submit">Crear usuario <span aria-hidden="true">→</span></button>
      </form>
    </section>
    <div class="managed-list">${result.users.map(renderUserRow).join("")}</div>`;

  document.querySelector<HTMLFormElement>("#user-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget as HTMLFormElement);
    try {
      await api("/api/users", {
        method: "POST",
        body: JSON.stringify({ username: data.get("username"), password: data.get("password"), role: data.get("role") }),
      });
      showMessage("Usuario creado.");
      await renderUsers();
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "No se pudo crear el usuario.", "error");
    }
  });

  document.querySelectorAll<HTMLButtonElement>(".user-toggle").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = Number(button.dataset.id);
      const active = button.dataset.active === "true";
      try {
        await api(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify({ isActive: !active }) });
        showMessage(active ? "Cuenta desactivada." : "Cuenta activada.");
        await renderUsers();
      } catch (error) {
        showMessage(error instanceof Error ? error.message : "No se pudo actualizar la cuenta.", "error");
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>(".user-password").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = Number(button.dataset.id);
      const password = window.prompt("Nueva contraseña (mínimo 12 caracteres):");
      if (password === null) return;
      try {
        await api(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify({ password }) });
        showMessage("Contraseña actualizada.");
      } catch (error) {
        showMessage(error instanceof Error ? error.message : "No se pudo cambiar la contraseña.", "error");
      }
    });
  });
}

async function refreshPublications(): Promise<void> {
  const result = await api<{ publications: ManagedPublication[] }>("/api/publications?manage=true");
  publications = result.publications;
  renderPublications();
}

function renderPanel(): void {
  if (!root || !currentUser) return;
  const canManageUsers = currentUser.role === "admin";
  root.innerHTML = `
    <header class="admin-header">
      <a class="brand" href="/"><span class="brand-mark">J</span><span>Fòrum dera <strong>Joenessa</strong><small>GESTIÓ</small></span></a>
      <div class="admin-account"><span>${escapeHtml(currentUser.username)} · ${canManageUsers ? "Administrador" : "Editor"}</span><button id="logout" class="small-button">Salir</button></div>
    </header>
    <div class="admin-layout">
      <aside class="admin-sidebar"><p class="eyebrow eyebrow-dark">PANEL DE GESTIÓN</p><button class="nav-item active" data-section="publications">Publicaciones</button>${canManageUsers ? `<button class="nav-item" data-section="users">Usuarios</button>` : ""}<a class="nav-item nav-public" href="/">Ver web pública ↗</a></aside>
      <main class="admin-main"><div id="notice" class="notice" hidden></div><section id="publications-section"></section>${canManageUsers ? `<section id="users-section" hidden></section>` : ""}</main>
    </div>`;
  document.querySelector<HTMLButtonElement>("#logout")?.addEventListener("click", async () => {
    try { await api("/api/auth/logout", { method: "POST" }); } finally { renderLogin(); }
  });
  document.querySelectorAll<HTMLButtonElement>(".nav-item[data-section]").forEach((button) => {
    button.addEventListener("click", async () => {
      const sectionName = button.dataset.section;
      document.querySelectorAll(".nav-item[data-section]").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      const publicationSection = document.querySelector<HTMLElement>("#publications-section");
      const userSection = document.querySelector<HTMLElement>("#users-section");
      if (publicationSection) publicationSection.hidden = sectionName !== "publications";
      if (userSection) userSection.hidden = sectionName !== "users";
      if (sectionName === "users") {
        try { await renderUsers(); }
        catch (error) { showMessage(error instanceof Error ? error.message : "No se pudieron cargar los usuarios.", "error"); }
      }
    });
  });
  void refreshPublications().catch((error: unknown) => {
    showMessage(error instanceof Error ? error.message : "No se pudieron cargar las publicaciones.", "error");
  });
}

async function startPanel(): Promise<void> {
  try {
    const result = await api<{ user: AdminUser }>("/api/auth/me");
    currentUser = result.user;
    renderPanel();
  } catch {
    currentUser = null;
    renderLogin();
  }
}

void startPanel();

export {};