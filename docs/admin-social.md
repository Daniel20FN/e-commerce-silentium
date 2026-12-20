# Redes: calendario y campañas semanales

`/admin/redes` es el planificador de contenido para Instagram. El responsable de
la tienda crea campañas (por ejemplo «Campaña de Navidad»), elige a qué semana
pertenecen, escribe indicaciones y añade fotos. La rutina semanal de redes lee
esas campañas para decidir qué publicaciones e historias preparar.

Esta sección solo guarda la planificación: no publica ni programa nada.

La pantalla tiene dos pestañas: **Calendario** (qué toca publicar cada día) y
**Campañas** (las fotos e indicaciones de las que salen esas piezas).

## Calendario de piezas

Una pieza es una tanda de historias o una publicación del feed, con sus imágenes
finales en orden, su día y hora de Colombia, y su texto. El panel no publica:
una persona abre la pieza, guarda las imágenes en el móvil y las sube desde la
app de Instagram. Se hace así porque Instagram reduce la calidad de las
historias que recibe por publicación automática.

- `SocialPiece`: `type` (`story` o `post`), `status` (`draft`, `scheduled`,
  `published`), `title` (1–80), `caption` (hasta 2200), `scheduledDate` (fecha
  sin hora), `scheduledTime` (`HH:MM`, 24 h, hora de Colombia), `publishedAt` y
  borrado lógico. `SocialPieceImage`: archivo en Storage con `position`; máximo
  10 por pieza.
- Estados: **Borrador** (recién preparada), **Programada** (aprobada por una
  persona) y **Publicada** (la marca quien la sube; el panel no lo detecta).
  `publishedAt` se fija al marcarla y se borra si vuelve a otro estado.
- Las imágenes se guardan **tal cual**, sin reducir ni recodificar
  (`SOCIAL_PIECE_MAX_IMAGE_BYTES`, 4 MB, bajo el límite de 4,5 MB de Vercel). No
  reutilizar `prepare_social_photo.ts` aquí: es para fotos de campaña.
- «Guardar imágenes» (`save_social_images.ts`) descarga los archivos originales
  y, en móviles, abre la hoja de compartir del sistema para guardarlos en la
  galería; en ordenador los descarga. Los archivos se piden antes del toque
  porque el móvil solo abre esa hoja dentro del gesto.
- La vista es una rejilla mensual de lunes a domingo desde `md` y una lista por
  días en móvil (`social_month.ts` calcula las semanas visibles).
- Ambas tablas son privadas (RLS, sin permisos para `anon` ni `authenticated`).
  Migración `20261220000000_social_pieces`; aplicarla antes de publicar.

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
- `GET/POST /api/admin/social/pieces` (`month`: `YYYY-MM`; por defecto el mes
  actual de Colombia; devuelve los días visibles en la rejilla)
- `PATCH/DELETE /api/admin/social/pieces/[id]`
- `POST /api/admin/social/pieces/[id]/images` (multipart, un archivo)
- `DELETE /api/admin/social/pieces/[id]/images/[imageId]`

## Conector MCP

- `social_list_campaigns` (lectura): campañas de una o varias semanas con sus
  indicaciones y la URL pública de cada foto. No hay escritura de campañas.
- `social_list_pieces` (lectura): piezas del calendario de un mes.
- `social_create_piece`: crea una pieza siempre como borrador.
- `social_update_piece`, `social_remove_piece_image`, `social_archive_piece`:
  solo sobre piezas en borrador (`social_piece_not_draft` en otro caso). Ninguna
  herramienta cambia el estado: aprobar y marcar como publicada es de personas.
- `social_prepare_piece_image` + `social_complete_piece_image`: subida directa a
  Storage con enlace firmado de un solo uso (`social_piece_upload.ts`). El
  servidor elige la ubicación (`catalog/social/pieza-<id>/…`); el agente envía
  los bytes con un `PUT` fuera de MCP y al completar se descarga el objeto, se
  comprueba que es JPEG, PNG o WebP de hasta 8 MB y se registra. Un archivo
  inválido se borra. Repetir la llamada con la misma ruta no duplica la imagen.
  Los bytes no pasan por la app, así que no les afecta el límite de 4,5 MB.

## Pruebas

`npm run test:file -- src/domains/admin/social` cubre las reglas de semana y de mes y
las validaciones. No hay suite de integración; no crear campañas de prueba contra la
base compartida sin archivarlas después.

## Vista previa

El detalle de una pieza muestra a la izquierda cómo se verá en Instagram de forma aproximada (`social_piece_preview.tsx`): las historias a pantalla completa con sus barras de progreso y las publicaciones como carrusel 4:5 con su texto. Solo enmarca las imágenes guardadas; no envía nada.

## Avisos 10 minutos antes

Cada dispositivo puede activar avisos desde el botón «Activar avisos» del calendario. Diez minutos antes de la hora de una pieza que siga sin publicar (borrador o programada) llega una notificación; al tocarla se abre el panel en esa pieza (`/admin/redes?pieza=<id>`).

- **Service worker** `public/panel-sw.js`: solo `push` y `notificationclick`. No tiene manejador `fetch` ni caché, así que stock, precios, sesiones y datos del panel siguen leyéndose siempre del servidor. Solo se registra cuando alguien activa los avisos.
- **Suscripciones**: tabla privada `SocialPushSubscription` (RLS, sin permisos para `anon`/`authenticated`), como máximo 10 dispositivos por persona. Solo reciben avisos administradores activos. Las suscripciones caducadas (404/410) se borran solas. Los endpoints nunca se registran en logs.
- **Rutas**: `GET/POST/DELETE /api/admin/social/reminders/subscription` y `POST /api/admin/social/reminders/test` (sesión de administrador, mismo origen); `POST /api/social/reminders/run` (sin cookies, `Authorization: Bearer $SOCIAL_REMINDER_SECRET`, excluida del middleware de sesión).
- **Sin duplicados**: `SocialPiece.reminderSentAt` se marca antes de enviar. Si la pieza cambia de día u hora se vuelve a avisar. Un aviso que no pudo salir a tiempo se envía hasta 20 minutos después de la hora; más tarde se descarta.
- **Variables de entorno** (servidor): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (URL https o `mailto:`; por defecto `APP_PUBLIC_URL`) y `SOCIAL_REMINDER_SECRET` (32 caracteres o más). Sin ellas el botón explica que los avisos no están configurados. Cambiar las claves VAPID invalida las suscripciones: cada dispositivo debe activarlos de nuevo.
- **Planificador**: algo debe llamar a `/api/social/reminders/run` cada minuto. Vercel Cron en el plan Hobby solo permite una vez al día, así que se usa `pg_cron` + `pg_net` en Supabase con el secreto guardado en Vault:

```sql
select vault.create_secret('<SOCIAL_REMINDER_SECRET>', 'social_reminder_secret');
select cron.schedule(
  'social-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://www.silentium-hogar.com/api/social/reminders/run',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'social_reminder_secret')
    )
  )
  where exists (
    select 1 from public."SocialPiece"
    where "deletedAt" is null
      and "reminderSentAt" is null
      and status <> 'published'
      and "scheduledDate" between current_date - 1 and current_date + 1
  );
  $$
);
```

La condición `where exists` evita llamar a la web cuando no hay nada cerca; la ventana exacta de 10 minutos la decide el servidor.

- **iPhone**: los avisos solo funcionan con el panel instalado en la pantalla de inicio (iOS 16.4 o posterior) y abierto desde ese icono.
- Aplicar la migración `20261221000000_social_reminders` antes de publicar.
