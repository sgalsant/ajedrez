/* Accesos con clave, parte de App: el modo docente (contraseña de esta pantalla) y las partes en pruebas (clave comprobada en el servidor). */
(function () {
  const { el } = UI;
  const SESION_MS = 60000;
  /* Partes sin validar: al tocarlas en «Aprender» se pide la clave de desarrollo. Para abrir una a todo el mundo, quitarla de aquí.
     A cada una, las pantallas que la forman. */
  const EN_PRUEBAS = { aperturas: ["aperturas", "apertura"] };
  const DESARROLLO_MS = 15 * 60000;   // sin tocar la pantalla
  const COMPROBAR = "https://ajedrez.sgalsant.workers.dev/api/desarrollo";
  /* ¿Se está en alguna de estas pantallas? */
  const en = (...nombres) => !!App.actual() && nombres.includes(App.actual().nombre);

  Object.assign(App, {
    /* Indicadores junto al nombre del instituto, con el botón para salir de cada acceso */
    prepararAcceso() {
      const marca = document.getElementById("marca");
      marca.append(el("span", { id: "marca-profesor", hidden: true },
        el("span", {}, "🔓 Modo docente"), el("span", { class: "sesion-tiempo" }),
        el("button", { onclick: ev => { ev.stopPropagation(); App.cerrarSesion(); UI.aviso("Has salido del modo docente"); } }, "Salir")));
      marca.append(el("span", { id: "marca-desarrollo", hidden: true },
        el("span", {}, Comp.conIcono("🛠", "En pruebas")),
        el("button", { onclick: ev => { ev.stopPropagation(); App.salirDesarrollo(); UI.aviso("Has salido del acceso de desarrollo"); }, "aria-label": "Salir del acceso de desarrollo" }, [el("span", { class: "largo" }, "Salir"), el("span", { class: "corto" }, "✕")])));
    },

    /* ---------- Sesión de profesor: caduca tras 60 s sin tocar la aplicación ---------- */
    sesionFin: 0,
    profesorActivo() { return Date.now() < App.sesionFin; },
    iniciarSesion() {
      App.sesionFin = Date.now() + SESION_MS;
      clearInterval(App.sesionReloj);
      App.sesionReloj = setInterval(App.pintarSesion, 500);
      App.pintarSesion();
    },
    /* Cada toque alarga los accesos abiertos */
    renovarAcceso() {
      if (App.profesorActivo()) App.sesionFin = Date.now() + SESION_MS;
      if (App.enDesarrollo()) App.desarrolloFin = Date.now() + DESARROLLO_MS;
    },
    cerrarSesion(porTiempo = false) {
      const estaba = App.sesionFin > 0;
      App.sesionFin = 0;
      clearInterval(App.sesionReloj);
      App.pintarSesion();
      if (!estaba) return;
      if (porTiempo) UI.aviso("Sesión docente cerrada por inactividad", 3500);
      if (en("profesor")) {
        document.querySelectorAll(".modal-fondo").forEach(m => m.remove());
        App.ir("inicio");
      }
    },
    pintarSesion() {
      const ind = document.getElementById("marca-profesor");
      if (!ind) return;
      const resto = App.sesionFin - Date.now();
      if (App.sesionFin && resto <= 0) { App.cerrarSesion(true); return; }
      const activo = resto > 0;
      if (ind.hidden === activo) {
        ind.hidden = !activo;
        document.body.classList.toggle("sesion-profesor", activo);
        App.medirMarca();
      }
      if (activo) ind.querySelector(".sesion-tiempo").textContent = Math.ceil(resto / 1000) + " s";
    },

    /* ---------- Acceso de desarrollo: abre las partes sin validar ----------
       La clave no está en la aplicación: la comprueba el servidor de Cloudflare. El acceso no se guarda: termina al salir,
       al recargar o tras 15 minutos sin tocar la pantalla. */
    desarrolloFin: 0,
    enDesarrollo: () => Date.now() < App.desarrolloFin,
    disponible: parte => !EN_PRUEBAS[parte] || App.enDesarrollo(),
    bloqueada: pantalla => Object.keys(EN_PRUEBAS).some(k => EN_PRUEBAS[k].includes(pantalla) && !App.disponible(k)),
    async comprobarClave(clave) {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
      try {
        const r = await fetch(COMPROBAR, { method: "POST", signal: c.signal, credentials: "omit", referrerPolicy: "no-referrer", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clave }) });
        const d = await r.json().catch(() => ({}));
        if (r.ok && d.ok === true) return "";
        return { 401: "Clave incorrecta.", 429: "Demasiados intentos. Espera un minuto.", 503: "La clave todavía no está puesta en el servidor." }[r.status] || "El servidor no ha podido comprobar la clave.";
      } catch (e) { return "No se ha podido conectar. Hace falta Internet para comprobar la clave."; } finally { clearTimeout(t); }
    },
    async pedirDesarrollo() {
      if (App.enDesarrollo()) return true;
      const campo = el("input", { type: "password", inputmode: "numeric", autocomplete: "off", maxlength: 40, class: "pin", "aria-label": "Clave de desarrollo" });
      const error = el("p", { class: "error-clave", role: "alert" });
      let ocupado = false;
      const entrar = async () => {
        if (ocupado || !campo.value) return;
        ocupado = true; error.textContent = "Comprobando…";
        const fallo = await App.comprobarClave(campo.value);
        ocupado = false;
        if (!campo.isConnected) return;
        if (fallo) { Sonido.tocar("error"); error.textContent = fallo; campo.value = ""; return; }
        App.desarrolloFin = Date.now() + DESARROLLO_MS;
        clearInterval(App.desarrolloReloj);
        App.desarrolloReloj = setInterval(App.pintarDesarrollo, 5000);
        App.pintarDesarrollo();
        UI.modal.cerrarActual();
      };
      campo.addEventListener("keydown", ev => { if (ev.key === "Enter") entrar(); });
      await UI.modal({ titulo: "🛠 Acceso de desarrollo", contenido: el("div", {}, el("p", {}, "Esta parte está en pruebas. Escribe la clave para abrirla."), campo, error,
        el("p", { class: "nota" }, "La clave se comprueba en el servidor y no se guarda en esta pantalla. El acceso termina al salir o tras 15 minutos sin usarla.")),
        botones: [{ texto: "Cancelar", valor: null }, { texto: "Entrar", clase: "prim", valor: null, antes: () => { entrar(); return false; } }] });
      return App.enDesarrollo();
    },
    salirDesarrollo() {
      App.desarrolloFin = 0;
      clearInterval(App.desarrolloReloj);
      App.pintarDesarrollo();
      if (en("inicio", "aprender", "tutorial", "profesor", ...Object.values(EN_PRUEBAS).flat())) App.ir("inicio");
    },
    pintarDesarrollo() {
      if (App.desarrolloFin && !App.enDesarrollo()) { App.salirDesarrollo(); return; }
      const ind = document.getElementById("marca-desarrollo");
      if (!ind || ind.hidden !== App.enDesarrollo()) return;
      ind.hidden = !App.enDesarrollo();
      App.medirMarca();
    }
  });
})();
