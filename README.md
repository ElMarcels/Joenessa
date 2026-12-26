# Fòrum dera Joenessa · Agenda Jove

Agenda juvenil del Valle de Arán: actividades, novedades, oportunidades y recursos en una web pública, con gestión privada de publicaciones y usuarios. La aplicación está escrita en TypeScript, usa funciones de Vercel y guarda los datos en PostgreSQL de Neon.

## Requisitos

- Node.js 20 o posterior
- Una base de datos PostgreSQL en Neon
- Vercel CLI para ejecutar las funciones localmente (`npx vercel dev`)

## Configuración local

1. Crea una base de datos en Neon y copia su cadena de conexión.
2. Copia `.env.example` a `.env.local` y configura `DATABASE_URL`, `OWNER_PASSWORD` y `SESSION_SECRET`. El propietario inicial usa `OWNER_USERNAME` (por defecto `joenessa-owner`). La contraseña debe tener al menos 12 caracteres y el secreto de sesión al menos 32. Para generar este último puedes ejecutar `node -e 'console.log(require("node:crypto").randomBytes(48).toString("base64url"))'`.
3. Instala y ejecuta:

```bash
npm install
npm test
npx vercel dev
```

La agenda estará en `http://localhost:3000/` y el panel en `http://localhost:3000/gestio/`. Al primer acceso a la base de datos se crean las tablas y el usuario propietario si aún no existe. El proceso no cambia la contraseña de un propietario ya creado.

## Despliegue en Vercel

Importa el repositorio en Vercel y configura estas variables en **Production** y **Preview** según corresponda:

- `DATABASE_URL`: cadena de conexión de Neon (usa la conexión pooled recomendada por Neon).
- `OWNER_USERNAME`: nombre de la cuenta propietaria inicial; opcional, por defecto `joenessa-owner`.
- `OWNER_PASSWORD`: contraseña privada de al menos 12 caracteres para crear el propietario inicial.
- `SESSION_SECRET`: valor aleatorio privado de al menos 32 caracteres para firmar las sesiones.

Vuelve a desplegar después de añadir o cambiar variables. La app crea el esquema automáticamente al recibir la primera petición. La base Neon debe mantenerse activa y accesible; los archivos del despliegue de Vercel no se usan como almacenamiento de datos.

## Gestión

En `/gestio/`, los administradores pueden crear cuentas de administrador o editor, activar/desactivar usuarios y restablecer sus contraseñas. Administradores y editores pueden crear, editar, publicar, dejar en borrador y borrar actividades, novedades, oportunidades y recursos. Las publicaciones no publicadas solo aparecen en gestión.

## Comprobaciones

```bash
npm run build
npm test
```