# Ajedrez para las pantallas del aula

Aplicación web de ajedrez para pantallas táctiles (65″ o más), ordenadores, tabletas y móviles, del IES Ana Luisa Benítez.
Se ejecuta entera en el navegador: HTML, CSS y JavaScript, sin compilación y sin necesidad de servidor.

- **Abrir:** https://ajedrez.sgalsant.workers.dev/ o https://sgalsant.github.io/ajedrez/
- **Presentación:** https://ajedrez.sgalsant.workers.dev/presentacion

| Carpeta o archivo | Contenido |
|---|---|
| `app/` | La aplicación. Es lo único que se publica en las dos direcciones. Su documentación: [`app/README.md`](app/README.md) |
| `servidor/` | Servidor opcional para reunir las partidas, **en fase de prueba**. `servidor/acceso` es la comprobación de la clave de desarrollo que se publica con la aplicación |
| `propuestas/` | Ideas guardadas para más adelante, sin implementar: [Conquista el tablero](propuestas/conquista-el-tablero/README.md) |
| `comprobar.sh` | Comprobaciones: se pasan en cada cambio y antes de publicar |
| `publicar-rama.sh`, `.github/workflows/` | Publicación automática |
| `wrangler.jsonc` | Configuración de Cloudflare |

## Publicar una versión

Los cambios en `main` **no llegan a las pantallas**. Solo se publica al crear una release:

1. Si se ha cambiado algo de `app/`: `python3 app/generar-sw.py`, y guardar también `app/sw.js`.
2. En GitHub, **Releases › Draft a new release**, con una etiqueta nueva (`v1.1`, por ejemplo) sobre `main`, y **Publish release**.

El proceso «Publicar» pasa las comprobaciones y, si todo va bien, lleva esa versión a los dos sitios: a GitHub Pages directamente y a Cloudflare a través de la rama `publicado`, que Cloudflare despliega sola. Las releases marcadas como *pre-release* no se publican.

**Volver a una versión anterior:** Actions › Publicar › Run workflow, y escribir su etiqueta.

La rama `publicado` la escribe el proceso; no hay que cambiarla a mano.

## Ajustes necesarios (una sola vez)

- **GitHub:** Settings › Pages › Source: **GitHub Actions**.
- **Cloudflare:** proyecto `ajedrez` conectado a este repositorio, con `publicado` como rama de producción, sin orden de compilación y con `npx wrangler deploy`.
