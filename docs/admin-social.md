# Redes: campañas semanales

`/admin/redes` es el planificador de contenido para Instagram. El responsable de
la tienda crea campañas (por ejemplo «Campaña de Navidad»), elige a qué semana
pertenecen, escribe indicaciones y añade fotos. La rutina semanal de redes lee
esas campañas para decidir qué publicaciones e historias preparar.

Esta sección solo guarda la planificación: no publica ni programa nada.

## Modelo

- `SocialCampaign`: nombre (1–80), `weekStart` (lunes, fecha sin hora),
  `guidance` (hasta 1000 caracteres) y borrado lógico con `deletedAt`.
- `SocialCampaignImage`: foto de una campaña. `source` es `upload` (archivo
  propio en Storage, con `bucket` y `path`) o `catalog` (referencia a una
  `CatalogImage` lista de un producto no eliminado; no duplica el archivo).
  Máximo 30 fotos por campaña.
- Ambas tablas son privadas: RLS activado y sin permisos para `anon` ni
  `authenticated`. Migración `20261219000000_social_campaigns`; aplicarla antes
  de publicar. Desarrollo y producción comparten base de datos.

## Semanas

Las semanas van de lunes a domingo en el calendario de Colombia
(`America/Bogota`) y se manejan como fechas `YYYY-MM-DD` (`social_week.ts`),
nunca como instantes, para que ningún huso las desplace. Solo se pueden crear o
mover campañas a la semana actual o posteriores; una campaña pasada conserva su
semana al editarse.

## Fotos

- Subida: `POST /api/admin/social/campaigns/[id]/images` (multipart). El
  servidor valida tipo y tamaño con las reglas de Storage, escribe en el ámbito
  `social` del bucket del catálogo y guarda la ubicación; el navegador nunca
  envía rutas ni URL. Si el registro falla, el archivo se elimina.
- Antes de subir, el navegador reduce las fotos grandes del móvil a 2160 px
  como máximo y las convierte a JPEG (`prepare_social_photo.ts`), para no
  superar el límite de 4,5 MB de Vercel.
- Las fotos subidas son públicas por enlace desde el momento de subirlas.
- Quitar una foto subida borra su archivo; quitar una de producto solo quita el
  vínculo. Archivar una campaña no borra archivos.

## Rutas

Todas exigen sesión de admin o superadmin activo y, en escrituras, mismo origen
(`social_route.ts`).

- `GET/POST /api/admin/social/campaigns` (`scope`: `current` o `past`)
- `PATCH/DELETE /api/admin/social/campaigns/[id]`
- `POST /api/admin/social/campaigns/[id]/images`
- `DELETE /api/admin/social/campaigns/[id]/images/[imageId]`
- `POST /api/admin/social/campaigns/[id]/catalog-images`
- `GET /api/admin/social/catalog-images` (`search` por nombre de producto)

## Conector MCP

`social_list_campaigns` (solo lectura) devuelve las campañas de una o varias
semanas con sus indicaciones y la URL pública de cada foto. No hay herramientas
de escritura para campañas.

## Pruebas

`npm run test:file -- src/domains/admin/social` cubre las reglas de semana y las
validaciones. No hay suite de integración; no crear campañas de prueba contra la
base compartida sin archivarlas después.
