# Instalar la web en el móvil

La web se puede añadir a la pantalla de inicio del móvil como si fuera una app.
Son dos apps distintas en el mismo dominio:

| App               | Se instala desde             | Abre en  | Icono                         |
| ----------------- | ---------------------------- | -------- | ----------------------------- |
| Silentium         | cualquier página pública     | `/`      | luna marrón sobre fondo claro |
| Silentium · Panel | cualquier página de `/admin` | `/admin` | luna clara sobre fondo marrón |

- Android (Chrome): menú ⋮ → «Añadir a pantalla de inicio» o «Instalar app».
- iPhone (Safari): Compartir → «Añadir a pantalla de inicio». iOS usa siempre
  `apple-icon.png`, así que las dos apps muestran allí el mismo icono.

## Cómo está hecho

- `src/app/manifest.ts` sirve `/manifest.webmanifest` (tienda) y
  `src/app/panel.webmanifest/route.ts` sirve `/panel.webmanifest` (panel). El
  layout del panel enlaza el suyo con `metadata.manifest`. Ambos salen de
  `web_app_manifest.ts`; los textos están en `storefront.install` y
  `admin.install` del diccionario.
- Iconos en `public/pwa/` (192, 512 y 512 «maskable» por app), generados desde
  `src/app/icon.svg`.
- Los dos manifiestos son públicos y están excluidos del middleware de sesión:
  el navegador los pide sin cookies.
- **No hay service worker.** Instalar solo crea el acceso directo y la ventana
  sin barra de navegador; no se guarda nada en caché ni funciona sin conexión.
  Es deliberado: stock, precios, sesión y panel se leen siempre del servidor.
  No añadir caché sin revisar `docs/navigation-performance.md`.
- `next-pwa` sigue en `next.config.ts` desde la plantilla inicial, pero no
  genera nada con la compilación actual (Turbopack): `/sw.js` no existe en
  producción.

## Avisos

El panel registra `public/panel-sw.js` únicamente cuando alguien activa los avisos de publicación en «Redes». Ese service worker solo muestra notificaciones: no intercepta peticiones ni guarda nada en caché. Ver `docs/admin-social.md`.

## Botón «Descargar app» del panel

La cabecera del panel muestra «Descargar app» (`admin_install_button.tsx`). En Chrome y Edge abre el diálogo de instalación del navegador, que se guarda al cargar la página (`admin_install_prompt.ts`, evento `beforeinstallprompt`). En Safari, Firefox o cuando el navegador no ofrece ese diálogo, el botón explica los pasos manuales. Se oculta cuando el panel ya se abre como app instalada. Los textos están en `admin.install`.
