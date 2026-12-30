/* Aprender: tutorial interactivo (lecciones cortas con desafíos en el tablero), acceso a las partidas históricas y al quiz (js/quiz.js).
 * El contenido está en js/lecciones.js. Todo por escrito, sin voz. */
(function () {
  const { el, plural } = UI;
  const retos = l => l.pasos.filter(p => p.tipo !== "ver").length;
  const hechas = () => Store.ajustes().leccionesHechas || [];

  App.pantallas.aprender = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Aprender");
      const n = hechas().length, total = LECCIONES.length;
      // Lo que está en pruebas pide la clave al tocarlo
      const abrir = async parte => { if (App.disponible(parte) || await App.pedirDesarrollo()) App.ir(parte); };
      const tarjeta = (clase, color, ico, titulo, sub, datos, accion) =>
        el("button", { class: "tarjeta " + clase, style: `background:${color}`, onclick: accion },
          el("span", { class: "ico" }, ico),
          el("div", {}, el("b", {}, titulo), el("small", {}, sub), el("span", { class: "nivel-datos" }, datos)));
      const aperturas = App.disponible("aperturas");
      cuerpo.append(el("div", { class: "niveles opciones-aprender" },
        tarjeta("", "#1f7a6c", "🎓", "Tutorial", "Aprende a jugar desde cero, paso a paso", n ? `${n} de ${total} lecciones` : `${total} lecciones`, () => App.ir("tutorial")),
        tarjeta("historicas", "#7a3fa0", "✨", "Partidas históricas", "Mira cómo se jugaron las más famosas", `${HISTORICAS.length} partidas`, () => App.ir("historicas")),
        tarjeta("quiz", "#a8620a", "❓", "Quiz", "Comprueba lo que has aprendido", `${PREGUNTAS.length} preguntas`, () => App.ir("quiz")),
        tarjeta("aperturas", "#8a3b52", "🚀", "Aperturas", aperturas ? "Empieza bien la partida" : "Próximamente", aperturas ? `${APERTURAS.length} temas` : "🔒 En pruebas", () => abrir("aperturas"))));
    }
  };

  App.pantallas.tutorial = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Tutorial", { volver: "aprender" });
      const h = hechas(), sig = LECCIONES.findIndex(l => !h.includes(l.id));
      cuerpo.append(
        el("div", { class: "fila cabecera-tutorial" },
          el("p", { class: "nota" }, `${plural(LECCIONES.length, "lección", "lecciones")} cortas y ${LECCIONES.reduce((s, l) => s + retos(l), 0)} desafíos. Puedes ir en orden o empezar por la que quieras.`),
          h.length ? el("button", { class: "btn", onclick: async () => { await Store.guardarAjustes({ leccionesHechas: [] }); App.ir("tutorial"); } }, "↺ Empezar de cero") : null),
        el("div", { class: "lecciones" }, ...LECCIONES.map((l, i) => {
          const hecha = h.includes(l.id);
          return Comp.ficha({ ico: l.ico, titulo: `${i + 1}. ${l.titulo}`, marca: hecha ? "✓" : i === sig ? "▶" : "",
            lineas: [el("small", {}, l.sub), el("small", { class: "nota" }, plural(retos(l), "desafío", "desafíos"))],
            clase: hecha ? "hecha" : i === sig ? "siguiente" : "", accion: () => App.ir("leccion", { id: l.id }) });
        })));
    }
  };

  let T = null;
  const esperar = ms => (T ? T.tiempo.esperar(ms) : new Promise(() => {}));

  App.pantallas.leccion = {
    montar(raiz, params) {
      const i = Math.max(0, LECCIONES.findIndex(l => l.id === params.id)), leccion = LECCIONES[i];
      const { zona, lateral } = Comp.pantallaTablero(raiz, `${i + 1}. ${leccion.titulo}`, { volver: "tutorial", clase: "leccion" });
      const config = Store.aspecto();
      T = { i, leccion, n: 0, ocupado: true, config, tiempo: UI.temporizadores(), entrenador: Comp.entrenador() };
      T.tablero = new Tablero(zona, { config, interactivo: true,
        puedeMover: (sq, cod) => !T.ocupado && !T.hecho && cod[0] === "w" && !["ver", "tocar"].includes(paso().tipo) && (!paso().pieza || paso().pieza === cod[1]),
        destinos: sq => Reglas.destinos(T.juego, sq),
        alTocarCasilla: tocar,
        alMover: mover });
      T.puntos = el("div", { class: "progreso-leccion" });
      T.bAtras = el("button", { class: "btn", "aria-label": "Paso anterior", onclick: () => cargar(T.n - 1) }, Comp.conIcono("◀", "Atrás"));
      T.bPista = el("button", { class: "btn b-pista", "aria-label": "Pista", onclick: pista }, Comp.conIcono("💡", "Pista"));
      T.bRepetir = el("button", { class: "btn", "aria-label": "Repetir", onclick: () => cargar(T.n) }, Comp.conIcono("↺", "Repetir"));
      T.bSeguir = el("button", { class: "btn prim", onclick: seguir }, "Siguiente ▶");
      lateral.append(T.puntos, T.entrenador.caja,
        el("div", { class: "navegacion botones-problema botones-leccion" }, T.bAtras, T.bPista, T.bRepetir, T.bSeguir));
      cargar(0);
    },
    desmontar() { if (T) { T.tiempo.terminar(); T.tablero.destruir(); T = null; } }
  };

  const paso = () => T.leccion.pasos[T.n];
  const poner = fen => { T.fen = fen; T.juego = Reglas.posicion(fen); };
  const jaque = () => (Reglas.casillaRey(T.juego, T.juego.turn()) ? Reglas.reyEnJaque(T.juego) : null);
  const enemigas = () => T.juego.board().flat().filter(c => c && c.color === "b" && c.type !== "k").map(c => c.square);
  const responder = (texto, clase) => T.entrenador.responder(texto, clase);
  /* ¿Sigue abierto el mismo paso? Se comprueba después de cada espera */
  const sigue = clave => !!T && T.clave === clave;
  /* El rival no juega: vuelve a tocar a las blancas */
  const paraBlancas = fen => { const f = fen.split(" "); f[1] = "w"; f[3] = "-"; return f.join(" "); };

  async function cargar(n) {
    T.tiempo.cancelar();
    T.n = Math.max(0, Math.min(n, T.leccion.pasos.length - 1));
    const p = paso(), clave = T.clave = {};
    T.k = 0; T.hecho = p.tipo === "ver"; T.ocupado = true;
    T.metas = [...(p.metas || [])];
    poner(p.fen);
    T.puntos.replaceChildren(...T.leccion.pasos.map((x, k) => el("span", { class: (k < T.n ? "pasado" : k === T.n ? "actual" : "") + (x.tipo === "ver" ? " lectura" : "") })));
    T.puntos.setAttribute("aria-label", `Paso ${T.n + 1} de ${T.leccion.pasos.length}`);
    T.entrenador.texto.textContent = p.t;
    responder("");
    T.tablero.limpiarEfectos(); T.tablero.deseleccionar();
    T.tablero.setFlechas(p.flechas || [], p.marcas || []);
    T.tablero.setEstrellas(T.metas);
    T.tablero.marcarUltima(null, null); T.tablero.marcarJaque(null);
    botones();
    await T.tablero.ponerPosicion(p.fen, { animar: false, sonido: false });
    if (!sigue(clave)) return;
    T.tablero.marcarJaque(jaque());
    T.ocupado = false; botones();
  }

  function botones() {
    const ver = paso().tipo === "ver", fin = T.n === T.leccion.pasos.length - 1;
    T.bAtras.disabled = T.n === 0;
    T.bPista.disabled = ver || T.hecho || T.ocupado;
    T.bRepetir.disabled = ver;
    T.bSeguir.disabled = !T.hecho;
    T.bSeguir.textContent = fin ? "Terminar ✓" : "Siguiente ▶";
  }

  function conseguido() {
    T.hecho = true; T.ocupado = false; botones();
    const frases = ["¡Muy bien!", "¡Perfecto!", "¡Eso es!", "¡Genial!"];
    responder("✓ " + (paso().ok || frases[T.n % frases.length]), "bien");
  }

  function tocar(sq) {
    if (T.ocupado || T.hecho || paso().tipo !== "tocar") return false;
    if (sq === paso().sol) { T.tablero.setFlechas([], [{ sq, color: "verde" }]); conseguido(); }
    else { T.tablero.setFlechas([], [{ sq, color: "rojo" }]); responder(`Esa es la casilla ${sq}. Prueba otra vez.`, "mal"); }
    return true;
  }

  async function mover(de, a) {
    if (T.ocupado || T.hecho) return;
    const p = paso(), clave = T.clave, antes = T.fen;
    T.ocupado = true;
    const m = await Comp.hacerJugada(T.juego, de, a, T.config.piezas);
    if (!sigue(clave)) return;
    if (!m) { T.ocupado = false; T.tablero.recolocar(); return; }
    botones();
    const uci = m.from + m.to;
    const bien = p.tipo === "serie" ? uci === p.sol[T.k]
      : p.tipo !== "jugada" ? true
      : p.sol ? p.sol.includes(uci) : Reglas.cumple(p.cond, T.juego);
    const ahogado = p.cond === "mate" && T.juego.isStalemate();
    if (T.k === 0) T.tablero.setFlechas([], []);
    if (bien) { T.metas = T.metas.filter(s => s !== m.to); T.tablero.setEstrellas(T.metas); }
    T.tablero.marcarUltima(m.from, m.to);
    T.tablero.marcarJaque(jaque());
    await T.tablero.ponerPosicion(T.juego.fen(), Reglas.animada(m));
    if (!sigue(clave)) return;
    if (!bien) {
      const fallo = { jaque: "Eso no es jaque. Prueba otra jugada.", mate: "Todavía no es mate. Prueba otra jugada." }[p.cond] || "Esa no es. Prueba otra vez.";
      responder(ahogado ? "¡Rey ahogado! No está en jaque y no puede mover: serían tablas." : p.mal || fallo, "mal");
      await esperar(1300);
      if (!sigue(clave)) return;
      poner(antes);
      T.tablero.marcarUltima(null, null);
      await T.tablero.ponerPosicion(antes, { animar: false, sonido: false });
      if (!sigue(clave)) return;
      T.tablero.marcarJaque(jaque());
      T.ocupado = false; botones();
      return;
    }
    responder("");
    T.k++;
    const mate = T.juego.isCheckmate();
    const quedan = { estrellas: () => T.metas.length, capturar: () => enemigas().length, serie: () => p.sol.length - T.k }[p.tipo];
    if (!quedan || !quedan()) {
      conseguido();
      if (mate) T.tablero.efectoMate(Reglas.casillaRey(T.juego, "b"));
      return;
    }
    poner(paraBlancas(T.juego.fen()));
    T.ocupado = false; botones();
  }

  /* Primera jugada del camino más corto hasta una estrella o una pieza negra */
  function camino(fen, metas, pieza) {
    let nivel = [[fen, null]]; const vistos = new Set([fen.split(" ")[0]]);
    for (let d = 0; d < 6 && nivel.length; d++) {
      const otro = [];
      for (const [f, primera] of nivel) {
        for (const m of Reglas.posicion(f).moves({ verbose: true })) {
          if (pieza && m.piece.toUpperCase() !== pieza) continue;
          const ini = primera || { de: m.from, a: m.to };
          if (metas.includes(m.to)) return ini;
          const piezas = m.after.split(" ")[0];
          if (!vistos.has(piezas)) { vistos.add(piezas); otro.push([paraBlancas(m.after), ini]); }
        }
      }
      nivel = otro;
    }
    return null;
  }

  function pista() {
    if (T.ocupado || T.hecho) return;
    const p = paso();
    if (p.tipo === "tocar") { T.tablero.setFlechas([], [{ sq: p.sol, color: "amarillo" }]); return; }
    let j = null;
    if (p.sol) j = Reglas.casillas(p.tipo === "serie" ? p.sol[T.k] : p.sol[0]);
    else if (p.tipo === "jugada") {
      const m = Reglas.buscarJugada(T.juego, (_, g) => Reglas.cumple(p.cond, g));
      j = m && { de: m.from, a: m.to };
    } else j = camino(T.fen, p.tipo === "estrellas" ? T.metas : enemigas(), p.pieza);
    if (j) T.tablero.setFlechas([{ ...j, color: "amarillo" }], []);
  }

  async function seguir() {
    if (!T || !T.hecho) return;
    if (T.n < T.leccion.pasos.length - 1) { cargar(T.n + 1); return; }
    const l = T.leccion, sig = LECCIONES[T.i + 1];
    await Store.guardarAjustes({ leccionesHechas: [...new Set([...hechas(), l.id])] });
    Sonido.tocar("mate");
    const r = await UI.modal({ titulo: "🎉 ¡Lección terminada!", cerrable: false,
      contenido: `<p>Has completado <b>${UI.esc(l.titulo)}</b>.</p>` + (sig ? `<p class="nota">La siguiente es <b>${UI.esc(sig.titulo)}</b>.</p>` : `<p class="nota">Era la última lección. ¡A jugar!</p>`),
      botones: [{ texto: "Ver las lecciones", valor: "lista" }, { texto: "❓ Quiz de esta lección", valor: "quiz" }, sig ? { texto: "Siguiente lección ▶", valor: "sig", clase: "prim" } : { texto: "♞ Jugar una partida", valor: "jugar", clase: "prim" }] });
    if (r === "sig") App.ir("leccion", { id: sig.id }); else if (r === "quiz") App.ir("quizJugar", { tema: l.id }); else App.ir(r === "jugar" ? "nueva" : "tutorial");
  }
})();
