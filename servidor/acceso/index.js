/* Acompaña a los archivos estáticos de la aplicación en Cloudflare. Solo hace una cosa: comprobar la clave de desarrollo,
   que abre las partes en pruebas. La clave se guarda como secreto CLAVE_DESARROLLO en el panel de Cloudflare; nunca aquí,
   porque el repositorio es público. No se guarda ni se anota nada de quien pregunta. */
import { huella } from "../comun.js";

const RUTA = "/api/desarrollo";
const ORIGENES = ["https://sgalsant.github.io", "null"];   // GitHub Pages y la aplicación abierta como archivo; la propia dirección no lo necesita

export default {
  async fetch(peticion, env) {
    const url = new URL(peticion.url);
    if (url.pathname !== RUTA) return new Response("No encontrado", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    const origen = peticion.headers.get("Origin"), cabeceras = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", Vary: "Origin" };
    if (ORIGENES.includes(origen)) cabeceras["Access-Control-Allow-Origin"] = origen;
    else if (origen && origen !== url.origin) return new Response(null, { status: 403, headers: cabeceras });
    const responder = (estado, datos) => Response.json(datos, { status: estado, headers: cabeceras });

    if (peticion.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cabeceras, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" } });
    if (peticion.method !== "POST") return responder(405, { error: "metodo" });
    if (!env.CLAVE_DESARROLLO) return responder(503, { error: "sin-configurar" });

    // Pocos intentos por conexión y también entre todas: una clave corta se podría adivinar probando
    const quien = peticion.headers.get("CF-Connecting-IP") || "sin-ip";
    const [uno, todos] = await Promise.all([env.LIMITE_CLAVE.limit({ key: quien }), env.LIMITE_CLAVE_TOTAL.limit({ key: "todos" })]);
    if (!uno.success || !todos.success) return responder(429, { error: "demasiados" });

    if (Number(peticion.headers.get("Content-Length") || 0) > 200) return responder(413, { error: "grande" });
    const texto = await peticion.text();
    let clave;
    try { clave = JSON.parse(texto.slice(0, 200)).clave; } catch (e) { return responder(400, { error: "datos" }); }
    if (typeof clave !== "string" || !clave) return responder(400, { error: "datos" });
    // Se comparan las huellas: tardan lo mismo se parezcan o no las claves
    const vale = (await huella(clave)) === (await huella(String(env.CLAVE_DESARROLLO).trim()));
    return vale ? responder(200, { ok: true }) : responder(401, { error: "clave" });
  }
};
