/* Aprender › Aperturas. EN PRUEBAS: solo con el acceso de desarrollo (EN_PRUEBAS, en js/acceso.js).
 * Cada línea se puede mirar (explicada jugada a jugada), repetir (la aplicación mueve por el rival) y seguir contra la máquina.
 * El contenido está en js/aperturas-datos.js y los problemas, en js/aperturas-problemas.js. */
(function () {
  const { el, plural } = UI;
  const GRUPOS = [["principios", "Primero, los principios"], ["aperturas", "Tres aperturas para empezar"]];
  const hechas = () => Store.ajustes().aperturasHechas || [];
  const clave = (a, n) => a.id + "/" + n;
  const jugadasDe = n => Math.ceil(n / 2);

  App.pantallas.aperturas = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Aperturas", { volver: "aprender" });
      const h = hechas();
      cuerpo.append(el("p", { class: "nota intro-aperturas" }, "🛠 En pruebas: contenido pendiente de validar. En cada tema puedes mirar las jugadas explicadas, repetirlas tú y seguir contra la máquina."));
      for (const [grupo, titulo] of GRUPOS) cuerpo.append(el("h2", { class: "titulo-quiz" }, titulo),
        el("div", { class: "lecciones" }, ...APERTURAS.filter(a => a.grupo === grupo).map(a => {
          const n = a.lineas.filter((l, i) => h.includes(clave(a, i))).length, toda = n === a.lineas.length;
          return Comp.ficha({ ico: a.ico, titulo: a.titulo, marca: toda ? "✓" : "▶", clase: toda ? "hecha" : "", accion: () => App.ir("apertura", { id: a.id }),
            lineas: [el("small", {}, a.sub), el("small", { class: "nota" }, plural(a.lineas.length, "línea", "líneas") + (n && !toda ? " · " + plural(n, "hecha", "hechas") : ""))] });
        })));
    }
  };

  let A = null, ultima = null;   // «ultima»: tema y línea a los que se vuelve desde los problemas, la máquina o el visor
  const esperar = ms => (A ? A.tiempo.esperar(ms) : new Promise(() => {}));

  App.pantallas.apertura = {
    montar(raiz, params) {
      if (params.id) ultima = { id: params.id, linea: 0, modo: "mira" };
      const a = ultima && APERTURAS.find(x => x.id === ultima.id);
      if (!a) { App.ir("aperturas"); return; }
      const { zona, lateral } = Comp.pantallaTablero(raiz, a.titulo, { volver: "aperturas", clase: "leccion apertura" });
      const config = Store.aspecto();
      A = { a, config, ocupado: true, modo: ultima.modo, tiempo: UI.temporizadores(), entrenador: Comp.entrenador({ etiqueta: "div" }) };
      A.tablero = new Tablero(zona, { config, interactivo: true,
        puedeMover: (sq, cod) => A.modo === "repite" && !A.ocupado && !A.fin && cod[0] === A.linea.bando,
        destinos: sq => Reglas.destinos(A.juego, sq),
        alMover: mover });
      A.chips = el("div", { class: "chips chips-apertura" });
      A.nav = el("div", { class: "navegacion botones-problema botones-leccion" });
      A.lista = el("div", { class: "jugadas" });
      A.mas = el("div", { class: "navegacion mas-apertura" });
      lateral.append(A.chips, A.entrenador.caja, A.nav, A.lista, A.mas);
      elegirLinea(ultima.linea);
    },
    desmontar() { if (A) { A.tiempo.terminar(); A.tablero.destruir(); A = null; } }
  };

  /* Todas las posiciones de la línea; la 0 es la inicial */
  function preparar(linea) {
    const g = new Reglas.Chess(), pos = [{ fen: g.fen(), t: linea.intro }];
    for (const [san, t, dibujo] of linea.jugadas) {
      const m = g.move(san), d = (dibujo || "").split(" ").filter(Boolean);
      pos.push({ fen: g.fen(), m, san, t, jaque: Reglas.reyEnJaque(g), mate: g.isCheckmate(),
        flechas: d.filter(x => x.length === 4).map(x => ({ ...Reglas.casillas(x), color: "verde" })),
        marcas: d.filter(x => x.length === 2).map(x => ({ sq: x, color: "amarillo" })) });
    }
    return pos;
  }

  function elegirLinea(n) {
    ultima.linea = n;
    A.n = n; A.linea = A.a.lineas[n]; A.pos = preparar(A.linea);
    A.tablero.setOrientacion(A.linea.bando);
    elegirModo(ultima.modo);
  }
  function elegirModo(modo) {
    ultima.modo = A.modo = modo;
    const chip = (texto, puesto, accion) => el("button", { class: "chip", "aria-pressed": String(puesto), onclick: accion }, texto);
    A.chips.replaceChildren(
      ...(A.a.lineas.length > 1 ? A.a.lineas.map((l, i) => chip((hechas().includes(clave(A.a, i)) ? "✓ " : "") + l.nombre, i === A.n, () => elegirLinea(i))) : []),
      el("span", { class: "salto" }),
      chip("👁 Mira", modo === "mira", () => elegirModo("mira")), chip("✋ Repite", modo === "repite", () => elegirModo("repite")));
    A.auto = false;
    if (modo === "mira") {
      A.nav.classList.remove("dos");
      A.bAtras = el("button", { class: "btn", "aria-label": "Jugada anterior", onclick: () => ver(A.i - 1) }, Comp.conIcono("◀", "Atrás"));
      A.bAuto = el("button", { class: "btn", onclick: alternarAuto });
      A.bInicio = el("button", { class: "btn", "aria-label": "Desde el principio", onclick: () => ver(0) }, Comp.conIcono("⏮", "Principio"));
      A.bSeguir = el("button", { class: "btn prim", onclick: () => (A.i < A.pos.length - 1 ? ver(A.i + 1) : elegirModo("repite")) });
      A.nav.replaceChildren(A.bInicio, A.bAtras, A.bAuto, A.bSeguir);
    } else {
      A.bPista = el("button", { class: "btn", onclick: pista }, "💡 Pista");
      A.nav.classList.add("dos");
      A.nav.replaceChildren(el("button", { class: "btn", onclick: () => elegirModo("repite") }, "↺ Empezar otra vez"), A.bPista);
    }
    const mas = [];
    if (!A.pos[A.pos.length - 1].mate) mas.push(el("button", { class: "btn", onclick: contraMaquina }, "🤖 Sigue contra la máquina"));
    if ((window.APERTURAS_PROBLEMAS || {})[A.a.id]) mas.push(el("button", { class: "btn", onclick: () => App.ir("problema", { apertura: { id: A.a.id, titulo: A.a.titulo } }) }, "🧩 Problemas"));
    if (A.a.historicas) mas.push(el("button", { class: "btn", onclick: famosas }, "✨ Partidas famosas"));
    A.mas.replaceChildren(...mas);
    A.mas.hidden = !mas.length;
    if (modo === "mira") ver(0); else empezar();
  }

  const responder = (texto, clase) => A.entrenador.responder(texto, clase);
  const escribir = (...ts) => A.entrenador.texto.replaceChildren(...ts.filter(Boolean).map(t => el("p", {}, t)));
  const conJugada = p => [el("b", {}, Reglas.sanES(p.san) + " "), p.t];
  function pintarLista() {
    Comp.listaJugadas(A.lista, [{}, ...A.pos.slice(1, A.modo === "mira" ? undefined : A.i + 1).map(p => ({ san: p.san }))], A.i, A.modo === "mira" ? ver : null);
  }

  /* Pone la posición i; devuelve false si mientras tanto se ha ido a otra */
  async function colocar(i, dibujos = true) {
    const antes = A.i, yo = A, vez = (A.vez = {});
    A.i = i;
    const p = A.pos[i];
    A.juego = new Reglas.Chess(p.fen);
    pintarLista();
    A.tablero.setFlechas([], []);
    A.tablero.marcarUltima(p.m ? p.m.from : null, p.m ? p.m.to : null);
    A.tablero.marcarJaque(p.jaque || null);
    await A.tablero.ponerPosicion(p.fen, p.m && i === antes + 1 ? { pista: { de: p.m.from, a: p.m.to, promocion: null } } : { animar: false, sonido: false });
    if (A !== yo || A.vez !== vez) return false;
    if (dibujos) A.tablero.setFlechas(p.flechas || [], p.marcas || []);
    if (p.mate && i === antes + 1) A.tablero.efectoMate(Reglas.casillaRey(A.juego, A.juego.turn()));
    return true;
  }

  /* ---------- Mira ---------- */
  async function ver(i, sola = false) {
    if (!sola) A.auto = false;
    A.tiempo.cancelar();
    const p = A.pos[i], ult = i === A.pos.length - 1;
    escribir(i ? conJugada(p) : p.t, ult ? A.linea.fin : null);
    responder("");
    A.bAtras.disabled = A.bInicio.disabled = i === 0;
    A.bAuto.disabled = ult;
    if (ult) A.auto = false;
    A.bAuto.replaceChildren(...(A.auto ? Comp.conIcono("⏸", "Parar") : Comp.conIcono("▶", "Automático")));
    A.bAuto.setAttribute("aria-label", A.auto ? "Parar" : "Que las jugadas se hagan solas");
    A.bSeguir.textContent = ult ? "Ahora tú ✋" : i ? "Siguiente ▶" : "Empezar ▶";
    if (!(await colocar(i)) || !A.auto) return;
    await esperar(1500 + p.t.length * 55);   // tiempo para leer
    if (A && A.auto && A.i === i) ver(i + 1, true);
  }
  function alternarAuto() {
    if (A.auto) { ver(A.i); return; }
    A.auto = true;
    ver(A.i + (A.i ? 1 : 0) || 1, true);
  }

  /* ---------- Repite ---------- */
  async function empezar() {
    A.tiempo.cancelar();
    A.i = -1; A.fin = false; A.fallos = 0; A.ocupado = true; A.bPista.disabled = true;
    escribir(`Repite la línea con ${A.linea.bando === "w" ? "blancas" : "negras"}. La aplicación mueve por el rival.`);
    responder("");
    if (await colocar(0, false)) turno();
  }
  async function turno() {
    if (A.i === A.pos.length - 1) { terminar(); return; }
    if (A.juego.turn() === A.linea.bando) {
      A.ocupado = false; A.fallos = 0; A.bPista.disabled = false;
      responder(`Te toca: jugada ${jugadasDe(A.i + 1)}.`);
      return;
    }
    A.ocupado = true; A.bPista.disabled = true;
    const yo = A, vez = A.vez;
    await esperar(A.i ? 1100 : 700);
    if (A !== yo || A.vez !== vez) return;
    const propia = A.i ? A.pos[A.i] : null, p = A.pos[A.i + 1];
    escribir(propia ? conJugada(propia) : null, conJugada(p));
    if (await colocar(A.i + 1, false)) turno();
  }
  async function mover(de, a) {
    if (A.ocupado || A.fin) return;
    A.ocupado = true;
    const yo = A, vez = A.vez, p = A.pos[A.i + 1];
    if (de !== p.m.from || a !== p.m.to) {
      A.tablero.recolocar();
      A.fallos++;
      Sonido.tocar("error");
      responder(A.fallos > 1 ? "Aquí se juega la de la flecha." : "Puede que sea buena, pero en esta línea se juega otra. Prueba otra vez.", "mal");
      if (A.fallos > 1) flecha();
      A.ocupado = false;
      return;
    }
    A.bPista.disabled = true;
    escribir(conJugada(p));
    responder("✓ ¡Eso es!", "bien");
    if (!(await colocar(A.i + 1, false)) || A !== yo || vez === A.vez) return;
    turno();
  }
  const flecha = () => { const { m } = A.pos[A.i + 1]; A.tablero.setFlechas([{ de: m.from, a: m.to, color: "amarillo" }], []); };
  function pista() {
    if (A.ocupado || A.fin) return;
    // Primero, la pieza; la segunda vez, la jugada
    const { m } = A.pos[A.i + 1];
    if (A.tablero.marcas && A.tablero.marcas.length) { flecha(); return; }
    A.tablero.setFlechas([], [{ sq: m.from, color: "amarillo" }]);
    responder("Mueve la pieza marcada.");
  }
  async function terminar() {
    A.fin = true; A.ocupado = true; A.bPista.disabled = true;
    escribir(conJugada(A.pos[A.i]), A.linea.fin);
    responder("🎉 ¡Línea completa!", "bien");
    if (!A.pos[A.i].mate) Sonido.tocar("promo");
    const yo = A, k = clave(A.a, A.n);
    if (hechas().includes(k)) return;
    await Store.guardarAjustes({ aperturasHechas: [...hechas(), k] });
    if (A === yo) A.chips.querySelectorAll(".chip")[A.n].prepend(A.a.lineas.length > 1 ? "✓ " : "");
  }

  /* ---------- Y después ---------- */
  function elegirEn(titulo, opciones, alElegir) {
    const lista = el("div", { class: "menu-acciones" }, ...opciones.map(([v, n]) => el("button", { class: "btn", onclick: () => { UI.modal.cerrarActual(); alElegir(v); } }, n)));
    UI.modal({ titulo, contenido: lista, botones: [{ texto: "Cerrar", valor: null }] });
  }
  function contraMaquina() {
    A.auto = false;
    const { a, linea, pos } = A;
    elegirEn("¿Con qué nivel?", Maquina.NIVELES.map(n => [n.id, `${n.ico} ${n.nombre}`]), nivel => App.ir("maquinaPartida", {
      apertura: { titulo: `${a.titulo} · ${linea.nombre}`, color: linea.bando, nivel, jugadas: pos.slice(1).map(p => p.m.from + p.m.to) } }));
  }
  function famosas() {
    A.auto = false;
    elegirEn("Partidas famosas con esta apertura", A.a.historicas.map(t => [t, t]), t => App.ir("visor", { registro: Historicas.registro(t), volver: "apertura" }));
  }
})();
