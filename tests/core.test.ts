import assert from "node:assert/strict";
import test from "node:test";
import { HttpError, publicErrorMessage } from "../api/_lib/http.js";
import { hashPassword, verifyPassword } from "../api/_lib/password.js";
import { parsePublication, parsePassword, parseRole, parseUsername, slugify } from "../api/_lib/validation.js";

const validPublication = {
  title: "Taller de montaña",
  kind: "activity",
  summary: "Una actividad al aire libre.",
  body: "Descripción del taller.",
  eventDate: "2027-07-14",
  startTime: "10:30",
  location: "Vielha",
  externalUrl: "https://example.org/actividad",
  isPublished: true,
};

test("valida publicación, fecha y URL; conserva borradores", () => {
  assert.deepEqual(parsePublication({ ...validPublication, isPublished: false }), {
    ...validPublication,
    isPublished: false,
  });
  assert.equal(parsePublication({ ...validPublication, eventDate: "", startTime: "" }).eventDate, null);
});

test("rechaza tipos, fechas y esquemas URL no válidos", () => {
  assert.throws(() => parsePublication({ ...validPublication, kind: "unknown" }), HttpError);
  assert.throws(() => parsePublication({ ...validPublication, eventDate: "2027-02-30" }), HttpError);
  assert.throws(() => parsePublication({ ...validPublication, externalUrl: "javascript:alert(1)" }), HttpError);
});

test("normaliza slugs con acentos y sufijos", () => {
  assert.equal(slugify("Fòrum dera Joenessa — Vielha"), "forum-dera-joenessa-vielha");
  assert.equal(slugify("!!!"), "publicacion");
});

test("valida nombres, roles y longitud mínima de contraseña", () => {
  assert.equal(parseUsername("joenessa.editor"), "joenessa.editor");
  assert.equal(parseRole("admin"), true);
  assert.equal(parseRole("editor"), false);
  assert.throws(() => parseUsername("x"), HttpError);
  assert.throws(() => parsePassword("short"), HttpError);
});

test("explica fallos de configuración sin mostrar detalles internos", () => {
  assert.match(publicErrorMessage(new Error("Falta configurar DATABASE_URL.")), /DATABASE_URL/);
  assert.match(publicErrorMessage(new Error("OWNER_USERNAME debe tener entre 3 y 32 caracteres válidos.")), /OWNER_USERNAME/);
  assert.match(publicErrorMessage(new Error("OWNER_PASSWORD debe tener al menos 12 caracteres.")), /OWNER_PASSWORD/);
  assert.match(publicErrorMessage(new Error("SESSION_SECRET debe tener al menos 32 caracteres.")), /SESSION_SECRET/);
  assert.doesNotMatch(publicErrorMessage(new Error("postgres://private-password@host/db")), /private-password/);
});

test("almacena contraseñas con hash y verifica credenciales", async () => {
  const hash = await hashPassword("una-clave-segura-123");
  assert.notEqual(hash, "una-clave-segura-123");
  assert.equal(await verifyPassword("una-clave-segura-123", hash), true);
  assert.equal(await verifyPassword("otra-clave-incorrecta", hash), false);
  assert.equal(await verifyPassword("clave", "formato-inválido"), false);
});