/* Arranque, navegación entre pantallas, pantalla de inicio, inactividad y créditos.
 * Otros archivos completan App: acceso.js (modo docente y partes en pruebas) e instalar.js. */
(function () {
  const { el, esc, plural } = UI;
  const pantallas = {};
  const PARAMS = new URLSearchParams(location.search);
  const MESA = /^[12]$/.test(PARAMS.get("mesa") || "") ? PARAMS.get("mesa") : null;   // mitad de la pantalla de dos tableros
  let actual = null;

  const breves = () => { try { return parseInt(localStorage.getItem("ajedrez-breves")) || 0; } catch (e) { return 0; } };
  const App = {
    pantallas,
    actual: () => actual,

    mesa: MESA,
    /* ¿Pantalla suficientemente grande para dos tableros? (el navegador no conoce las pulgadas:
       se usa la resolución, como en el diseño de gran pantalla) */
    caben2: () => window.innerWidth >= 1600 && window.innerHeight >= 880 && window.innerWidth > window.innerHeight,
    async arrancar() {
      if (MESA) {
        document.body.classList.add("mitad");
        const nombre = document.querySelector(".marca-nombre");
        if (nombre) nombre.textContent = "Tablero " + MESA;
      }
      App.medirMarca();
      const boton = document.getElementById("marca-boton");
      if (MESA) boton.title = "Ir al inicio";
      boton.addEventListener("click", () => App.irPortada());
      window.addEventListener("resize", App.medirMarca);
      const logo = document.getElementById("marca-logo");
      if (logo) logo.addEventListener("load", App.medirMarca);
      await Store.iniciar();
      // Si se dejó activado el modo de dos tableros y la pantalla es grande, se vuelve a él
      if (!MESA && Store.ajustes().modoDos && Store.ajustes().dosTableros !== "nunca" && App.caben2()) { location.replace("dos.html"); return; }
      Sonido.activo = Store.ajustes().ultimaConfig.sonido !== false;
      this.aplicarDiseno();
      document.body.classList.toggle("barra-oculta", !!Store.ajustes().barraOculta);
      document.body.append(el("button", { id: "mostrar-barra", title: "Mostrar la barra", onclick: () => App.mostrarBarra(true) }, "▾ Menú"));
      App.prepararAcceso();
      window.addEventListener("resize", () => this.aplicarDiseno());
      this.vigilarInactividad();
      Servidor.iniciar();
      // Pantalla completa automática: al primer toque (los navegadores exigen un gesto de la persona)
      window.addEventListener("pointerdown", () => {
        if (MESA) { try { parent.postMessage({ ajedrez: "gesto" }, location.origin === "null" ? "*" : location.origin); } catch (e) {} return; }
        if (App.puedeCompleta() && !App.enCompleta() && !App.completaApagada && Store.ajustes().pantallaCompleta !== false) App.entrarCompleta();
      }, true);
      const alCambiar = () => document.querySelectorAll(".boton-completa").forEach(b => (b.innerHTML = App.iconoCompleta()));
      document.addEventListener("fullscreenchange", alCambiar);
      document.addEventListener("webkitfullscreenchange", alCambiar);
      if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
        const habiaVersion = !!navigator.serviceWorker.controller;
        navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => r.update()).catch(() => {});
        // Si llega una versión nueva, se recarga (en el inicio enseguida; en otra pantalla, al volver al inicio)
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (!habiaVersion) return;
          if (actual && actual.nombre === "inicio") location.reload(); else App.recargarAlVolver = true;
        });
      }
      App.prepararInstalacion();
      // Al abrir, la presentación (salvo en cada mitad de los dos tableros o si se ha desactivado)
      // Al volver de dos tableros a uno con una partida en marcha, esa partida sigue en el tablero único
      const seguir = !MESA && sessionStorage.getItem("ajedrez-seguir");
      if (seguir) { sessionStorage.removeItem("ajedrez-seguir");
        const breve = sessionStorage.getItem("ajedrez-seguir-breve"); sessionStorage.removeItem("ajedrez-seguir-breve");
        const p = breve ? JSON.parse(breve) : Store.obtener("partidas", seguir);
        if (p && p.estado === "en_curso") { this.ir("partida", { reanudar: seguir, seguir: true, registro: breve ? p : null }); return; } }
      this.ir(!MESA && Store.ajustes().presentacion !== false ? "presentacion" : "inicio");
    },

    /* No se registran nombres: se juega entre «Blancas» y «Negras». Las partidas antiguas con ficha (id) también se muestran así;
       sin ficha hay un nombre que se puede ver: contra la máquina o de un PGN. */
    nombre: (p, lado) => (p[lado].id ? (lado === "blancas" ? "Blancas" : "Negras") : p[lado].nombre),

    /* Partidas iniciadas en esta pantalla, terminen como terminen (acabadas, sin terminar, caducadas o en pausa).
       No cuenta las importadas de otras pantallas. Las anteriores a esta función, sin marca de pantalla, cuentan si llevan el nombre de esta pantalla. */
    partidasIniciadas() {
      return Store.todos("partidas").filter(App.esPropia).length + breves();
    },
    esPropia: p => p.tipo === "partida" && !p.importada && (p.dispositivo ? p.dispositivo === Store.dispositivo() : (p.pantalla || "") === (Store.ajustes().nombrePantalla || "")),
    // Las partidas libres breves no se guardan: solo se cuenta que se iniciaron
    contarBreve() { try { localStorage.setItem("ajedrez-breves", breves() + 1); } catch (e) {} },

    // Partidas en pausa de esta pantalla (o de esta mitad), la última primero
    enPausa: () => Store.todos("partidas").filter(p => p.estado === "en_curso" && (!MESA || (p.mesa || null) === MESA))
      .sort((a, b) => (b.modificado || "").localeCompare(a.modificado || "")),

    /* ---------- Caducidad: las partidas en pausa que no se continúan en el plazo se dan por terminadas ---------- */
    caduca: p => {
      const dias = Store.ajustes().caducidadDias;
      return dias ? new Date(new Date(p.modificado || p.inicio).getTime() + dias * 864e5) : null;
    },
    /* No se comprueba periódicamente: solo cuando hace falta, es decir, al mostrar una lista de partidas
       (inicio, «Continuar partida», «Partidas guardadas», modo docente), al abrir una para continuarla y al descargar datos.
       Marca las caducadas en el momento (la lista que se pinta justo después ya sale bien) y las guarda. */
    caducarPartidas() {
      const ahora = new Date(), guardados = [];
      for (const p of Store.todos("partidas")) {
        if (p.estado !== "en_curso") continue;
        if (actual && actual.nombre === "partida" && App.partidaAbierta === p.id) continue;   // la que se está jugando ahora
        const fin = App.caduca(p);
        if (fin && fin <= ahora) {
          // el final es la última vez que se jugó (si no, la duración contaría los días en pausa)
          p.estado = "abandonada"; p.causa = "caducada"; p.fin = p.modificado || p.inicio; p.caducadaEl = ahora.toISOString();
          guardados.push(Store.guardar("partidas", p));
        }
      }
      return Promise.all(guardados);
    },

    /* Al tocar el nombre del instituto: a la portada (en cada mitad de los dos tableros, a su inicio).
       Con una partida en marcha se pregunta antes, igual que con «← Volver». */
    irPortada() {
      if (!actual || document.querySelector(".modal-fondo")) return;
      App.ir(MESA || actual.nombre === "presentacion" ? "inicio" : "presentacion");
    },

    /* Cambia de pantalla. Cada pantalla es {montar(contenedor, params), desmontar?(), alInactividad?()} */
    async ir(nombre, params = {}) {
      if (actual && actual.def.antesDeSalir) {
        const seguir = await actual.def.antesDeSalir();
        if (seguir === false) return;
      }
      if (actual && actual.def.desmontar) actual.def.desmontar();
      if (nombre === "inicio" && App.recargarAlVolver) { location.reload(); return; }
      if (App.bloqueada(nombre)) nombre = "inicio";
      const raiz = document.getElementById("app");
      raiz.innerHTML = "";
      const def = pantallas[nombre];
      if (["inicio", "continuar", "guardadas", "profesor"].includes(nombre) || (nombre === "partida" && params.reanudar)) App.caducarPartidas();
      actual = { nombre, def };
      def.montar(raiz, params);
      window.scrollTo(0, 0);
    },

    /* Crea la estructura común de una pantalla: barra con título, botón de volver y acciones. */
    pantalla(raiz, titulo, { volver = "inicio", acciones = [] } = {}) {
      const barra = el("div", { class: "barra" },
        volver ? el("button", { class: "btn peq volver", onclick: () => App.ir(volver) }, "← Volver") : null,
        el("h1", {}, titulo),
        el("div", { class: "acciones" }, acciones),
        App.puedeCompleta() && !MESA ? el("button", { class: "btn peq boton-completa", title: "Pantalla completa (sin la barra del navegador)", onclick: () => App.alternarCompleta(), html: App.iconoCompleta() }) : null,
        el("button", { class: "btn peq ocultar-barra", title: "Ocultar la barra (el nombre del instituto sigue visible)", onclick: () => App.mostrarBarra(false) }, "▴"));
      const cuerpo = el("div", { class: "contenido" });
      const p = el("div", { class: "pantalla" }, barra, cuerpo);
      raiz.append(p);
      return { pantalla: p, barra, cuerpo };
    },

    /* ---------- Pantalla completa (solo se ve la aplicación, sin la barra del navegador) ---------- */
    // Icono dibujado (SVG): esquinas hacia fuera para entrar, hacia dentro para salir
    iconoCompleta: (dentro = App.enCompleta()) => `<svg viewBox="0 0 24 24" width="1.1em" height="1.1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dentro
      ? '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>' : '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'}</svg>`,
    puedeCompleta: () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
    enCompleta: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
    entrarCompleta() {
      const d = document.documentElement;
      try {
        const r = d.requestFullscreen ? d.requestFullscreen({ navigationUI: "hide" }) : d.webkitRequestFullscreen && d.webkitRequestFullscreen();
        if (r && r.catch) r.catch(() => {});
      } catch (e) {}
    },
    alternarCompleta() {
      if (App.enCompleta()) {
        App.completaApagada = true;   // no se vuelve a activar sola hasta recargar
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else { App.completaApagada = false; App.entrarCompleta(); }
    },

    /* La barra deja sitio al nombre del instituto, que cambia de ancho con los indicadores de acceso */
    medirMarca: () => document.documentElement.style.setProperty("--ancho-marca", document.getElementById("marca").offsetWidth + "px"),
    /* Oculta o muestra la barra superior. La marca del instituto siempre queda a la vista. */
    mostrarBarra(si) {
      document.body.classList.toggle("barra-oculta", !si);
      Store.guardarAjustes({ barraOculta: !si });
      window.dispatchEvent(new Event("resize"));
    },

    /* Diseño de gran pantalla: automático (pantallas de 1600×880 px o más), forzado o desactivado en Ajustes. */
    aplicarDiseno() {
      const d = Store.ajustes().diseno || "auto";
      const gran = !!MESA || d === "gran" || (d === "auto" && window.innerWidth >= 1600 && window.innerHeight >= 880);
      if (document.body.classList.contains("gran") !== gran) {
        document.body.classList.toggle("gran", gran);
        window.dispatchEvent(new Event("resize"));
      }
      App.medirMarca();
    },

    /* Código QR de la aplicación, con forma de tablero (img/qr-tablero.svg; lo genera generar-qr.py). Lleva siempre a la dirección de Cloudflare. */
    imagenQR: () => el("img", { class: "qr-tablero", src: "img/qr-tablero.svg", alt: "Código QR de la aplicación, con forma de tablero de ajedrez" }),
    verQR() {
      return UI.modal({ titulo: "📱 Ajedrez en tu móvil", clase: "modal-qr", contenido: el("div", {}, App.imagenQR(),
        el("p", {}, "Apunta con la cámara del móvil y toca el enlace."), el("p", { class: "url-qr" }, "ajedrez.sgalsant.workers.dev"),
        el("p", { class: "nota" }, "No hay que registrarse. Las partidas se guardan en cada dispositivo.")),
        botones: [{ texto: "Cerrar", valor: null, clase: "prim" }] });
    },

    vigilarInactividad() {
      let t;
      const reiniciar = () => {
        clearTimeout(t);
        const min = Store.ajustes().inactividadMin;
        if (!min) return;
        t = setTimeout(() => {
          if (!actual) return;
          if (actual.def.alInactividad) { actual.def.alInactividad(); return; }
          document.querySelectorAll(".modal-fondo").forEach(m => m.remove());
          if (actual.nombre !== "inicio") { App.ir("inicio"); reiniciar(); }
          else if (Store.ajustes().escaparate !== false) App.ir("escaparate");
        }, min * 60000);
      };
      ["pointerdown", "keydown"].forEach(ev => window.addEventListener(ev, () => { reiniciar(); App.renovarAcceso(); }, true));
      reiniciar();
    }
  };

  /* ---------- Inicio ---------- */
  pantallas.inicio = {
    montar(raiz) {
      const { cuerpo, pantalla } = App.pantalla(raiz, "Ajedrez en el aula", { volver: null });
      pantalla.classList.add("pantalla-inicio");
      const enCurso = App.enPausa();
      const rejilla = el("div", { class: "inicio" });
      const ofrecer2 = !MESA && App.caben2() && Store.ajustes().dosTableros !== "nunca";
      if (!ofrecer2 && !MESA) rejilla.classList.add("sin-dos");   // «Profesorado» ocupa el hueco de «Dos tableros»
      const conContador = (t, n) => { if (!n) return t; t.querySelector("div").append(el("span", { class: "contador-tarjeta" }, plural(n, "partida iniciada", "partidas iniciadas"))); return t; };
      const tarjeta = (ico, titulo, sub, color, accion, clase = "") =>
        el("button", { class: "tarjeta " + clase, style: `background:${color}`, onclick: accion, disabled: clase.includes("deshabilitada"), "aria-disabled": clase.includes("deshabilitada") ? "true" : null },
          el("span", { class: "ico" }, ico), el("div", {}, el("b", {}, titulo), el("small", {}, sub)));
      rejilla.append(...[
        conContador(el("button", { class: "tarjeta principal", onclick: () => App.ir("nueva") },
          el("span", { class: "duelo", "aria-hidden": "true" }, el("img", { class: "rey", src: rutaPieza("staunty", "wK"), alt: "" }), el("img", { class: "dama", src: rutaPieza("staunty", "bQ"), alt: "" })),
          el("div", {}, el("b", {}, "Jugar"), el("small", {}, "Partida para dos"))), App.partidasIniciadas()),
        tarjeta("🤖", "Contra la máquina", "Elige entre 5 niveles", "#a8327a", () => App.ir("maquina"), "maquina"),
        tarjeta("✎", "Explicación", "Explica jugadas en el tablero", "#6a4c9c", () => App.ir("explicacion")),
        tarjeta("📂", "Partidas guardadas", "Repasa las partidas", "#1d4f8c", () => App.ir("guardadas")),
        enCurso.length
          ? tarjeta("⏯", "Continuar partida", `${enCurso.length} en pausa`, "#b36a00", () => App.ir("continuar"), "continuar")
          : tarjeta("⏯", "Continuar partida", "Ninguna en pausa", "#b36a00", null, "deshabilitada"),
        tarjeta("🧩", "Problemas", "Resuelve en solitario o en duelo", "#2e8b57", () => App.ir("problemas"), "problemas"),
        tarjeta("🏁", "Torneo", "Próximamente", "#b5473a", null, "deshabilitada"),
        tarjeta("🎓", "Aprender", "Tutorial, quiz y partidas históricas", "#2a8c8c", () => App.ir("aprender"), "aprender"),
        ofrecer2 ? tarjeta("◫", "Dos tableros", "Dos partidas a la vez", "#0f6e74", async () => {
          await Store.guardarAjustes({ modoDos: true }); location.href = "dos.html"; }, "dos") : null,
        MESA ? tarjeta("▣", "Un solo tablero", "Volver a toda la pantalla", "#0f6e74", () => parent.postMessage({ ajedrez: "uno" }, "*"), "dos") : null,
        tarjeta("🔒", "Profesorado", "Gestión y ajustes", "#555b63", async () => { if (await UI.pedirPIN()) App.ir("profesor"); })
      ].filter(Boolean));
      // Portada y panel lateral (solo visibles en gran pantalla)
      const portada = el("div", { class: "portada" }, el("h2", {}, "♞ Ajedrez en el aula"), el("p", {}, "Juega, aprende y comparte una partida"));
      const terminadas = Store.todos("partidas").filter(p => p.estado === "terminada");
      const semana = terminadas.filter(p => (Date.now() - new Date(p.fin || p.inicio)) < 7 * 864e5).length;
      const panel = el("aside", { class: "panel-inicio" },
        el("div", { class: "caja cifras" },
          el("div", {}, el("b", {}, terminadas.length), el("span", {}, "partidas jugadas")),
          el("div", {}, el("b", {}, semana), el("span", {}, "esta semana")),
          el("div", {}, el("b", {}, new Set(Store.todos("problemas").filter(r => r.resueltos).map(r => r.problema)).size), el("span", {}, "problemas resueltos"))),
        App.instalable() ? el("button", { class: "caja instalar-panel", onclick: () => App.instalar() },
          el("b", {}, "⬇ Instalar la aplicación"), el("span", {}, "Icono en el escritorio, a pantalla completa y sin internet")) : null,
        MESA ? null : el("button", { class: "caja qr-panel", onclick: () => App.verQR() }, App.imagenQR(),
          el("span", { class: "datos" }, el("b", {}, "📱 En tu móvil"), el("span", {}, "Escanea el tablero con la cámara. Toca para verlo más grande."))));
      cuerpo.append(el("div", { class: "inicio-envoltura" }, portada, rejilla, panel),
        el("div", { class: "pie" }, Store.ajustes().nombrePantalla ? [el("span", { class: "ubicacion" }, "📍 " + Store.ajustes().nombrePantalla), " · "] : null,
          el("button", { onclick: () => App.ir("creditos") }, "Créditos y licencias"), " · ",
          el("button", { onclick: () => { location.href = "presentacion.html"; } }, "Presentación de la aplicación"),
          el("span", { class: "enlace-qr" }, " · ", el("button", { onclick: () => App.verQR() }, "📱 Código QR")),
          App.instalable() ? el("div", {}, el("button", { class: "boton-instalar", onclick: () => App.instalar() }, "⬇ Instalar la aplicación en este equipo")) : null));
    }
  };

  /* ---------- Continuar partida: todas las partidas en pausa ---------- */
  /* Dar por terminada una partida en pausa. Si está protegida, hace falta su contraseña o la contraseña docente. */
  async function dejarSinTerminar(p) {
    if (p.clavePausa && !App.profesorActivo()) {
      const campo = el("input", { type: "password", inputmode: "numeric", autocomplete: "off", maxlength: 5, class: "pin", placeholder: "•••••" });
      const r = await UI.modal({ titulo: "🔒 Partida protegida", contenido: el("div", {},
        el("p", {}, "Para dar por terminada esta partida hace falta su contraseña o la contraseña docente."), campo),
        botones: [{ texto: "Cancelar", valor: null }, { texto: "Soy docente", valor: "profesor" },
          { texto: "Aceptar", clase: "prim", valor: "clave", antes: () => {
            if (UI.huella(p.id + ":" + campo.value.trim()) === p.clavePausa) return true;
            Sonido.tocar("error"); UI.aviso("Contraseña incorrecta"); campo.value = ""; campo.focus(); return false;
          } }] });
      if (r === null) return false;
      if (r === "profesor" && !(await UI.pedirPIN("Dar por terminada una partida protegida"))) return false;
    }
    if (!(await UI.confirmar("Dejar sin terminar", "La partida se guardará como «sin terminar». ¿Continuar?"))) return false;
    p.estado = "abandonada"; p.fin = new Date().toISOString(); p.causa = "abandonada";
    await Store.guardar("partidas", p);
    UI.aviso("Partida guardada como «sin terminar»");
    return true;
  }
  App.dejarSinTerminar = dejarSinTerminar;

  const paradaEl = iso => {
    const d = new Date(iso), hora = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
    return d.toDateString() === new Date().toDateString() ? `a las ${hora}` : `el ${d.toLocaleDateString("es-ES", { day: "numeric", month: "numeric" })} a las ${hora}`;
  };
  pantallas.continuar = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Continuar partida");
      const pintar = () => {
        cuerpo.innerHTML = "";
        const enCurso = App.enPausa();
        if (!enCurso.length) {
          cuerpo.append(el("div", { class: "vacio" }, "No hay partidas en pausa."),
            el("div", { style: "text-align:center" }, el("button", { class: "btn prim", onclick: () => App.ir("nueva") }, "♞ Jugar una partida")));
          return;
        }
        const lista = el("div", { class: "lista-pausadas" });
        enCurso.forEach(p => lista.append(el("div", { class: "fila-pausada" },
          el("button", { class: "retomar", onclick: () => App.ir("partida", { reanudar: p.id }) },
            el("span", { class: "nombres" }, (p.clavePausa ? "🔒 " : "") + "Partida", Reglas.es960(p) ? el("span", { class: "etiqueta" }, "960") : null),
            el("span", { class: "detalle" }, `empezada ${UI.fecha(p.inicio)} · parada ${paradaEl(p.modificado || p.inicio)}` +
              ` · ${plural(Math.ceil(p.jugadas.length / 2), "jugada", "jugadas")}` + (p.jugadas.length ? ` · última: ${Reglas.sanES(p.jugadas[p.jugadas.length - 1].san)}` : "") +
              (p.ritmo ? ` · relojes ${UI.reloj(p.relojes.w)} / ${UI.reloj(p.relojes.b)}` : "") +
              (App.caduca(p) ? ` · se da por terminada el ${App.caduca(p).toLocaleDateString("es-ES", { day: "numeric", month: "numeric" })} si no se continúa` : "")),
            el("span", { class: "btn prim peq" }, "▶ Continuar")),
          el("button", { class: "btn borde-peligro peq", title: "Dejar sin terminar", onclick: async () => { if (await dejarSinTerminar(p)) pintar(); } }, "✕ Dejar sin terminar"))));
        const dias = Store.ajustes().caducidadDias;
        cuerpo.append(el("p", { class: "nota" }, "Toca una partida para continuarla donde se quedó. Las que tienen 🔒 piden su contraseña." +
          (dias ? ` Si una partida no se continúa en ${plural(dias, "día", "días")}, se da por terminada automáticamente.` : "")), lista);
      };
      pintar();
    }
  };

  /* ---------- Créditos ---------- */
  pantallas.creditos = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Créditos y licencias");
      cuerpo.innerHTML = `
        <div class="seccion"><h2>Aplicación</h2>
          <p>Aplicación de ajedrez para las pantallas táctiles del IES Ana Luisa Benítez.</p>
          <p>Evaluación: <b>Stockfish 19</b> (versión ligera de <b>Stockfish.js</b>, de Nathan Rugg y Chess.com), licencia <a href="js/motor/LICENCIA-GPL-3.0.txt">GPL-3.0</a>. Código fuente: github.com/nmrugg/stockfish.js y github.com/official-stockfish/Stockfish.</p>
          <p>Reglas del ajedrez: <b>chess.js</b> de Jeff Hlywa, licencia BSD-2.</p>
          <p>Partidas históricas: jugadas tomadas de las colecciones de partidas de <b>pgnmentor.com</b>; títulos y explicaciones propios.</p>
          <p>Problemas: selección de la <b>base de datos de problemas de Lichess</b> (database.lichess.org), de dominio público (CC0).</p>
          <p><a href="presentacion.html">Ver la presentación de la aplicación</a></p></div>
        <div class="seccion"><h2>Juegos de piezas</h2>
          <p class="nota">Recopilados por el proyecto Lichess. Los de licencia «no comercial» se usan solo con fines educativos.</p>
          <ul class="creditos">${PIEZAS.map(p => `<li><b>${esc(p.nombre)}</b> — ${esc(p.autor)} — ${esc(p.licencia)}</li>`).join("")}</ul></div>`;
      cuerpo.append(diagnostico());
    }
  };

  /* Diagnóstico: datos del navegador y últimos errores, para poder averiguar qué falla en una pantalla concreta */
  function diagnostico() {
    let errores = [];
    try { errores = JSON.parse(localStorage.getItem("ajedrez-errores") || "[]"); } catch (e) {}
    let prueba = "correcta";
    try {   // reproduce en memoria una partida histórica corta, como hace la bienvenida
      const g = new Reglas.Chess();
      (window.HISTORICAS || []).slice(0, 3).forEach(h => Reglas.soloJugadas(h.jugadas).forEach(san => g.move(san)));
      if (!window.HISTORICAS) prueba = "no se han cargado las partidas históricas";
      else prueba += ` (${HISTORICAS.length} partidas cargadas)`;
    } catch (e) { prueba = "falla: " + (e && e.message || e); }
    const sop = (n, v) => `${n}: ${v ? "sí" : "NO"}`;
    const datos = [
      `Navegador: ${navigator.userAgent}`,
      `Pantalla: ${innerWidth} × ${innerHeight} px (densidad ${devicePixelRatio})`,
      `Prueba de reproducción: ${prueba}`,
      [sop("aspect-ratio", CSS.supports && CSS.supports("aspect-ratio: 1")), sop("animaciones", !!Element.prototype.animate),
       sop("replaceChildren", !!Element.prototype.replaceChildren), sop("contenedores CSS", CSS.supports && CSS.supports("container-type: inline-size"))].join(" · ")
    ];
    const caja = el("div", { class: "seccion diagnostico" }, el("h2", {}, "Diagnóstico"),
      el("p", { class: "nota" }, "Si algo no funciona en esta pantalla, haz una foto de este apartado y envíasela a quien mantiene la aplicación."),
      el("pre", {}, datos.join("\n") + "\n\nÚltimos errores:\n" + (errores.length ? errores.map(x => `${UI.fecha(x.t)}  ${x.e}`).join("\n") : "(ninguno)")),
      el("button", { class: "btn peq", onclick: () => { localStorage.removeItem("ajedrez-errores"); App.ir("creditos"); } }, "Borrar el registro de errores"));
    return caja;
  }

  window.App = App;
})();
