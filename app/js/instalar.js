/* Instalar la aplicación (icono en el escritorio o en la pantalla de inicio), parte de App. */
(function () {
  Object.assign(App, {
    prepararInstalacion() {
      window.addEventListener("beforeinstallprompt", ev => { ev.preventDefault(); window.avisoInstalar = ev; });
      window.addEventListener("appinstalled", () => {
        window.avisoInstalar = null;
        UI.aviso("✓ Aplicación instalada. Ya puedes abrirla desde su icono.");
        if (App.actual() && App.actual().nombre === "inicio") App.ir("inicio");
      });
    },
    // Ojo: en el navegador, la pantalla completa (la que se activa al primer toque) también da «display-mode: fullscreen».
    // Solo se considera instalada si está a pantalla completa sin haberla pedido la página.
    instalada: () => matchMedia("(display-mode: standalone), (display-mode: minimal-ui)").matches || navigator.standalone === true ||
      (matchMedia("(display-mode: fullscreen)").matches && !App.enCompleta()),
    // Se ofrece siempre que no esté ya instalada: si el navegador permite instalar directamente (Chrome, Edge…)
    // se abre su ventana; si no, se explican los pasos para ese navegador.
    instalable: () => !App.mesa && location.protocol.startsWith("http") && !App.instalada(),
    async instalar() {
      const ev = window.avisoInstalar;
      if (ev) {
        window.avisoInstalar = null;
        try { ev.prompt(); await ev.userChoice; return; } catch (e) {}
      }
      const ua = navigator.userAgent;
      const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const android = /Android/.test(ua);
      const edge = /Edg\//.test(ua), firefox = /Firefox\//.test(ua), samsung = /SamsungBrowser/.test(ua);
      const safari = /Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua);
      let titulo = "Instalar en este equipo", pasos;
      if (ios) {
        titulo = "Instalar en este iPhone o iPad";
        pasos = `<p>Hay que usar <b>Safari</b>:</p><ol><li>Toca el botón <b>Compartir</b> (el cuadrado con una flecha hacia arriba).</li>
          <li>Elige <b>«Añadir a pantalla de inicio»</b> (puede que tengas que deslizar hacia abajo).</li><li>Toca <b>«Añadir»</b>.</li></ol>`;
      } else if (android) {
        pasos = `<ol><li>Abre el menú del navegador (<b>⋮</b> arriba a la derecha${samsung ? ", o <b>☰</b> abajo en Samsung Internet" : ""}).</li>
          <li>Elige <b>«Instalar aplicación»</b> o <b>«Añadir a pantalla de inicio»</b>.</li><li>Confirma con <b>«Instalar»</b>.</li></ol>`;
      } else if (firefox) {
        pasos = `<p>Firefox no permite instalar aplicaciones web en el ordenador. Abre esta misma dirección con <b>Microsoft Edge</b> o <b>Google Chrome</b> y pulsa de nuevo «Instalar en este equipo».</p>`;
      } else if (safari) {
        pasos = `<ol><li>En la barra de menús de Safari, abre <b>Archivo</b>.</li><li>Elige <b>«Añadir al Dock»</b>.</li></ol><p>Necesita macOS Sonoma (14) o posterior.</p>`;
      } else if (edge) {
        pasos = `<ol><li>Pulsa el icono <b>⊕ «Aplicación disponible»</b> a la derecha de la barra de direcciones,</li>
          <li>o abre el menú <b>···</b> › <b>Aplicaciones</b> › <b>«Instalar este sitio como aplicación»</b>.</li><li>Confirma con <b>«Instalar»</b>.</li></ol>`;
      } else {
        pasos = `<ol><li>Pulsa el icono de instalar <b>(⊕ o una pantalla con una flecha)</b> a la derecha de la barra de direcciones,</li>
          <li>o abre el menú <b>⋮</b> › <b>«Transmitir, guardar y compartir»</b> › <b>«Instalar página como aplicación»</b> (en versiones anteriores: <b>«Instalar Ajedrez…»</b>).</li><li>Confirma con <b>«Instalar»</b>.</li></ol>`;
      }
      UI.modal({ titulo, contenido: pasos + `<p class="nota">Quedará un icono de Ajedrez en el escritorio o en la pantalla de inicio. La aplicación se abrirá a pantalla completa y funcionará también sin internet.</p>`,
        botones: [{ texto: "Entendido", valor: true, clase: "prim" }] });
    }
  });
})();
