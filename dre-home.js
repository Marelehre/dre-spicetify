// NAME: DRE Home
// DESCRIPTION: Replaces the Spotify home page (recommendations) with your own text, image or video. Settings in the profile menu. English / Deutsch.
(function dreHome() {
  if (!(window.Spicetify && Spicetify.Platform && Spicetify.Platform.History && Spicetify.Menu && Spicetify.PopupModal && Spicetify.showNotification && document.querySelector(".Root__main-view"))) {
    setTimeout(dreHome, 300);
    return;
  }

  // ---------- Language (shared with DRE Cover) ----------
  const LANG_KEY = "dre:lang"; // "auto" | "en" | "de"
  const STRINGS = {
    en: {
      menu: "DRE Home",
      title: "DRE Home settings",
      language: "Language",
      langAuto: "Automatic (Spotify language)",
      enabled: "Replace home page",
      show: "Show",
      text: "Text",
      image: "Image",
      video: "Video",
      source: "Source",
      srcUrl: "Link (URL)",
      srcFile: "File from PC",
      url: "URL",
      file: "File",
      fit: "Fit",
      fitCover: "Fill",
      fitContain: "Show all",
      zoom: "Zoom",
      posX: "Position left/right",
      posY: "Position up/down",
      muted: "Mute video",
      overlayText: "Show text on top",
      size: "Size",
      color: "Color",
      reset: "Reset",
      save: "Save",
      selected: "Selected: ",
      warnUnsupported: " ⚠ Spotify can't play this format. Please use WebM (VP9).",
      warnMp4: " ⚠ MP4 usually doesn't work in Spotify (no H.264). WebM (VP9) recommended.",
      fileStored: (n) => `Saved file available (${n})`,
      noFile: "No file saved yet",
      saved: "DRE Home saved",
      fileSaveError: (e) => "Couldn't save the file: " + e,
      imageError: "DRE Home: Couldn't load the image.",
      videoCodecError: "DRE Home: Spotify can't play this video format (e.g. MP4/H.264). Please use WebM (VP9).",
      videoError: (m) => "DRE Home: Couldn't load the video. " + m,
    },
    de: {
      menu: "DRE Home",
      title: "DRE Home Einstellungen",
      language: "Sprache",
      langAuto: "Automatisch (Spotify-Sprache)",
      enabled: "Startseite ersetzen",
      show: "Anzeigen",
      text: "Text",
      image: "Bild",
      video: "Video",
      source: "Quelle",
      srcUrl: "Link (URL)",
      srcFile: "Datei vom PC",
      url: "URL",
      file: "Datei",
      fit: "Anpassen",
      fitCover: "Ausfüllen",
      fitContain: "Ganz anzeigen",
      zoom: "Zoom",
      posX: "Position links/rechts",
      posY: "Position oben/unten",
      muted: "Video stumm",
      overlayText: "Text darüber anzeigen",
      size: "Größe",
      color: "Farbe",
      reset: "Zurücksetzen",
      save: "Speichern",
      selected: "Ausgewählt: ",
      warnUnsupported: " ⚠ Dieses Format kann Spotify nicht abspielen – bitte WebM (VP9) verwenden.",
      warnMp4: " ⚠ MP4 geht in Spotify meist nicht (H.264 fehlt) – WebM (VP9) empfohlen.",
      fileStored: (n) => `Gespeicherte Datei vorhanden (${n})`,
      noFile: "Noch keine Datei gespeichert",
      saved: "DRE Home gespeichert",
      fileSaveError: (e) => "Datei konnte nicht gespeichert werden: " + e,
      imageError: "DRE Home: Bild konnte nicht geladen werden.",
      videoCodecError: "DRE Home: Spotify kann dieses Videoformat nicht abspielen (z. B. MP4/H.264). Bitte WebM (VP9) verwenden.",
      videoError: (m) => "DRE Home: Video konnte nicht geladen werden. " + m,
    },
  };
  const langSetting = () => localStorage.getItem(LANG_KEY) || "auto";
  function lang() {
    const s = langSetting();
    if (s === "en" || s === "de") return s;
    let loc = "";
    try { loc = (Spicetify.Locale && Spicetify.Locale.getLocale && Spicetify.Locale.getLocale()) || ""; } catch {}
    loc = loc || navigator.language || "en";
    return loc.toLowerCase().startsWith("de") ? "de" : "en";
  }
  const t = (key, ...args) => {
    const v = STRINGS[lang()][key] ?? STRINGS.en[key];
    return typeof v === "function" ? v(...args) : v;
  };

  // ---------- Settings ----------
  const KEY = "dre-home:settings";
  const DEFAULTS = {
    enabled: true,
    mode: "text", // text | image | video
    text: "DRE",
    textColor: "",
    textSize: 18, // vw
    mediaSource: "url", // url | file
    imageUrl: "",
    videoUrl: "",
    fit: "cover", // cover | contain
    scale: 100, // %
    posX: 50, // %
    posY: 50, // %
    videoMuted: true,
    overlayText: false, // also show text on top of image/video
  };
  function load() {
    try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}")); }
    catch { return Object.assign({}, DEFAULTS); }
  }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
  let settings = load();

  // ---------- Local files (IndexedDB, so large videos work too) ----------
  function db() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("dre-home", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function putFile(name, blob) {
    const d = await db();
    return new Promise((res, rej) => {
      const tx = d.transaction("files", "readwrite");
      tx.objectStore("files").put(blob, name);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  }
  async function getFile(name) {
    const d = await db();
    return new Promise((res, rej) => {
      const r = d.transaction("files").objectStore("files").get(name);
      r.onsuccess = () => res(r.result || null); r.onerror = () => rej(r.error);
    });
  }
  const objectUrls = {};
  async function fileUrl(name) {
    const blob = await getFile(name);
    if (!blob) return "";
    if (objectUrls[name]) URL.revokeObjectURL(objectUrls[name]);
    objectUrls[name] = URL.createObjectURL(blob);
    return objectUrls[name];
  }

  // ---------- Styles ----------
  const style = document.createElement("style");
  style.id = "dre-home-style";
  style.textContent = `
    body.dre-home .Root__main-view { position: relative; }
    body.dre-home .main-view-container__scroll-node-child,
    body.dre-home .main-home-content,
    body.dre-home [data-testid="home-page"] { visibility: hidden !important; }
    #dre-home-overlay {
      display: none; position: absolute; inset: 0; z-index: 5;
      align-items: center; justify-content: center; overflow: hidden;
      background: var(--spice-main, #121212); border-radius: 8px;
    }
    body.dre-home #dre-home-overlay { display: flex; }
    #dre-home-overlay .dre-media { position: absolute; inset: 0; width: 100%; height: 100%; }
    #dre-home-overlay .dre-text {
      position: relative; z-index: 1; font-weight: 900; letter-spacing: 0.15em;
      text-align: center; white-space: pre-wrap; padding: 0 24px;
      color: var(--spice-text, #fff); text-shadow: 0 0 40px rgba(0,0,0,0.5); user-select: none;
    }
    .dre-settings { display: flex; flex-direction: column; gap: 14px; min-width: 420px; }
    .dre-settings .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .dre-settings label { font-weight: 600; }
    .dre-settings input[type=text], .dre-settings textarea, .dre-settings select {
      flex: 1; max-width: 260px; padding: 6px 8px; border-radius: 4px;
      border: 1px solid var(--spice-button-disabled, #555);
      background: var(--spice-main-elevated, #242424); color: var(--spice-text, #fff); font: inherit;
    }
    .dre-settings textarea { resize: vertical; min-height: 40px; }
    .dre-settings .hint { font-size: 12px; opacity: .7; }
    .dre-settings .tabs { display: flex; gap: 6px; }
    .dre-settings .tabs button, .dre-settings .btn {
      padding: 6px 14px; border-radius: 999px; border: none; cursor: pointer; font-weight: 700;
      background: var(--spice-main-elevated, #333); color: var(--spice-text, #fff);
    }
    .dre-settings .tabs button.active, .dre-settings .btn.primary {
      background: var(--spice-button, #1ed760); color: var(--spice-main, #000);
    }
    .dre-settings .section { display: flex; flex-direction: column; gap: 10px; }
    .dre-settings .hidden { display: none; }
  `;
  document.head.appendChild(style);

  // ---------- Overlay ----------
  function ensureOverlay() {
    const main = document.querySelector(".Root__main-view");
    let overlay = document.getElementById("dre-home-overlay");
    if (main && !overlay) {
      overlay = document.createElement("div");
      overlay.id = "dre-home-overlay";
      main.appendChild(overlay);
      render();
    }
    return overlay;
  }

  let renderToken = 0;
  async function render() {
    const overlay = document.getElementById("dre-home-overlay");
    if (!overlay) return;
    const token = ++renderToken;
    const s = settings;
    let mediaEl = null;

    if (s.mode === "image" || s.mode === "video") {
      const src = s.mediaSource === "file"
        ? await fileUrl(s.mode)
        : (s.mode === "image" ? s.imageUrl : s.videoUrl);
      if (token !== renderToken) return;
      if (src) {
        if (s.mode === "image") {
          mediaEl = document.createElement("img");
          mediaEl.addEventListener("error", () => Spicetify.showNotification(t("imageError"), true, 5000));
        } else {
          mediaEl = document.createElement("video");
          mediaEl.autoplay = true; mediaEl.loop = true; mediaEl.playsInline = true;
          mediaEl.muted = s.videoMuted;
          mediaEl.addEventListener("error", () => {
            const msg = (mediaEl.error && mediaEl.error.message) || "";
            const codec = /NO_SUPPORTED_STREAMS|codec|format/i.test(msg);
            Spicetify.showNotification(codec ? t("videoCodecError") : t("videoError", msg), true, 6000);
          });
        }
        mediaEl.className = "dre-media";
        mediaEl.src = src;
        mediaEl.style.objectFit = s.fit;
        const px = Number(s.posX ?? 50), py = Number(s.posY ?? 50);
        mediaEl.style.objectPosition = `${px}% ${py}%`;
        mediaEl.style.transformOrigin = `${px}% ${py}%`;
        mediaEl.style.transform = `scale(${(Number(s.scale) || 100) / 100})`;
      }
    }

    overlay.innerHTML = "";
    if (mediaEl) overlay.appendChild(mediaEl);
    if (s.mode === "text" || s.overlayText || !mediaEl) {
      const el = document.createElement("span");
      el.className = "dre-text";
      el.textContent = s.text || "";
      el.style.fontSize = `clamp(40px, ${Number(s.textSize) || 18}vw, 400px)`;
      if (s.textColor) el.style.color = s.textColor;
      overlay.appendChild(el);
    }
  }

  // Only play the video while the home page is visible
  function syncVideo(isHome) {
    const v = document.querySelector("#dre-home-overlay video");
    if (!v) return;
    if (isHome) v.play().catch(() => {}); else v.pause();
  }

  function update(location) {
    const path = (location && location.pathname) || Spicetify.Platform.History.location.pathname;
    const isHome = settings.enabled && (path === "/" || path === "/home" || path.startsWith("/home/"));
    ensureOverlay();
    document.body.classList.toggle("dre-home", isHome);
    syncVideo(isHome);
  }

  // ---------- Settings window ----------
  function openSettings() {
    const s = Object.assign({}, settings);
    let langChoice = langSetting();
    const pendingFiles = {};
    const el = document.createElement("div");
    el.className = "dre-settings";

    // Builds the window in the current language; called again when the language changes.
    function build() {
      el.innerHTML = `
        <div class="row">
          <label for="dre-lang">${t("language")}</label>
          <select id="dre-lang">
            <option value="auto">${t("langAuto")}</option>
            <option value="en">English</option>
            <option value="de">Deutsch</option>
          </select>
        </div>
        <div class="row">
          <label for="dre-enabled">${t("enabled")}</label>
          <input type="checkbox" id="dre-enabled">
        </div>
        <div class="row">
          <label>${t("show")}</label>
          <div class="tabs">
            <button data-mode="text">${t("text")}</button>
            <button data-mode="image">${t("image")}</button>
            <button data-mode="video">${t("video")}</button>
          </div>
        </div>

        <div class="section" id="dre-media-section">
          <div class="row">
            <label>${t("source")}</label>
            <select id="dre-source">
              <option value="url">${t("srcUrl")}</option>
              <option value="file">${t("srcFile")}</option>
            </select>
          </div>
          <div class="row" id="dre-url-row">
            <label for="dre-url">${t("url")}</label>
            <input type="text" id="dre-url" placeholder="https://...">
          </div>
          <div class="row" id="dre-file-row">
            <label>${t("file")}</label>
            <input type="file" id="dre-file">
          </div>
          <div class="hint" id="dre-file-hint"></div>
          <div class="row">
            <label>${t("fit")}</label>
            <select id="dre-fit">
              <option value="cover">${t("fitCover")}</option>
              <option value="contain">${t("fitContain")}</option>
            </select>
          </div>
          <div class="row">
            <label for="dre-scale">${t("zoom")} <span id="dre-scale-val"></span></label>
            <input type="range" id="dre-scale" min="10" max="400" step="5">
          </div>
          <div class="row">
            <label for="dre-posx">${t("posX")}</label>
            <input type="range" id="dre-posx" min="0" max="100" step="1">
          </div>
          <div class="row">
            <label for="dre-posy">${t("posY")}</label>
            <input type="range" id="dre-posy" min="0" max="100" step="1">
          </div>
          <div class="row" id="dre-mute-row">
            <label for="dre-muted">${t("muted")}</label>
            <input type="checkbox" id="dre-muted">
          </div>
          <div class="row">
            <label for="dre-overlaytext">${t("overlayText")}</label>
            <input type="checkbox" id="dre-overlaytext">
          </div>
        </div>

        <div class="section" id="dre-text-section">
          <div class="row">
            <label for="dre-text">${t("text")}</label>
            <textarea id="dre-text"></textarea>
          </div>
          <div class="row">
            <label for="dre-size">${t("size")}</label>
            <input type="range" id="dre-size" min="3" max="30" step="1">
          </div>
          <div class="row">
            <label for="dre-color">${t("color")}</label>
            <input type="color" id="dre-color">
          </div>
        </div>

        <div class="row" style="justify-content:flex-end">
          <button class="btn" id="dre-reset">${t("reset")}</button>
          <button class="btn primary" id="dre-save">${t("save")}</button>
        </div>
      `;
      bind();
      refresh();
    }

    const $ = (id) => el.querySelector("#" + id);
    function refresh() {
      $("dre-lang").value = langChoice;
      $("dre-enabled").checked = s.enabled;
      el.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("active", b.dataset.mode === s.mode));
      const media = s.mode !== "text";
      $("dre-media-section").classList.toggle("hidden", !media);
      $("dre-text-section").classList.toggle("hidden", media && !s.overlayText);
      $("dre-source").value = s.mediaSource;
      $("dre-url-row").classList.toggle("hidden", s.mediaSource !== "url");
      $("dre-file-row").classList.toggle("hidden", s.mediaSource !== "file");
      $("dre-file-hint").classList.toggle("hidden", s.mediaSource !== "file");
      $("dre-file").accept = s.mode === "video" ? "video/webm,video/*" : "image/*";
      $("dre-url").value = s.mode === "video" ? s.videoUrl : s.imageUrl;
      $("dre-mute-row").classList.toggle("hidden", s.mode !== "video");
      $("dre-fit").value = s.fit;
      $("dre-muted").checked = s.videoMuted;
      $("dre-scale").value = s.scale;
      $("dre-scale-val").textContent = `(${s.scale}%)`;
      $("dre-posx").value = s.posX;
      $("dre-posy").value = s.posY;
      $("dre-overlaytext").checked = s.overlayText;
      $("dre-text").value = s.text;
      $("dre-size").value = s.textSize;
      $("dre-color").value = s.textColor || "#ffffff";
      if (media && s.mediaSource === "file") {
        const pending = pendingFiles[s.mode];
        if (pending) {
          let warn = "";
          if (s.mode === "video" && pending.type && !document.createElement("video").canPlayType(pending.type)) warn = t("warnUnsupported");
          else if (s.mode === "video" && /mp4|quicktime|x-m4v/i.test(pending.type)) warn = t("warnMp4");
          $("dre-file-hint").textContent = t("selected") + pending.name + warn;
        } else {
          getFile(s.mode).then((b) => {
            $("dre-file-hint").textContent = b ? t("fileStored", b.name || s.mode) : t("noFile");
          });
        }
      }
    }

    // Live preview on the home page while dragging
    function preview() {
      const m = document.querySelector("#dre-home-overlay .dre-media");
      if (!m) return;
      m.style.objectPosition = `${s.posX}% ${s.posY}%`;
      m.style.transformOrigin = `${s.posX}% ${s.posY}%`;
      m.style.transform = `scale(${s.scale / 100})`;
    }

    function bind() {
      $("dre-lang").addEventListener("change", (e) => {
        langChoice = e.target.value;
        localStorage.setItem(LANG_KEY, langChoice);
        updateMenuNames();
        window.dispatchEvent(new Event("dre:lang"));
        build();
        // Re-display so the window title switches language too
        Spicetify.PopupModal.display({ title: t("title"), content: el, isLarge: true });
      });
      el.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => { s.mode = b.dataset.mode; refresh(); }));
      $("dre-enabled").addEventListener("change", (e) => (s.enabled = e.target.checked));
      $("dre-source").addEventListener("change", (e) => { s.mediaSource = e.target.value; refresh(); });
      $("dre-url").addEventListener("input", (e) => { if (s.mode === "video") s.videoUrl = e.target.value.trim(); else s.imageUrl = e.target.value.trim(); });
      $("dre-file").addEventListener("change", (e) => { const f = e.target.files[0]; if (f) { pendingFiles[s.mode] = f; refresh(); } });
      $("dre-fit").addEventListener("change", (e) => (s.fit = e.target.value));
      $("dre-muted").addEventListener("change", (e) => (s.videoMuted = e.target.checked));
      $("dre-scale").addEventListener("input", (e) => { s.scale = Number(e.target.value); $("dre-scale-val").textContent = `(${s.scale}%)`; preview(); });
      $("dre-posx").addEventListener("input", (e) => { s.posX = Number(e.target.value); preview(); });
      $("dre-posy").addEventListener("input", (e) => { s.posY = Number(e.target.value); preview(); });
      $("dre-overlaytext").addEventListener("change", (e) => { s.overlayText = e.target.checked; refresh(); });
      $("dre-text").addEventListener("input", (e) => (s.text = e.target.value));
      $("dre-size").addEventListener("input", (e) => (s.textSize = Number(e.target.value)));
      $("dre-color").addEventListener("input", (e) => (s.textColor = e.target.value));

      $("dre-reset").addEventListener("click", () => { Object.assign(s, DEFAULTS); refresh(); });
      $("dre-save").addEventListener("click", async () => {
        try {
          for (const [name, f] of Object.entries(pendingFiles)) await putFile(name, f);
        } catch (err) {
          Spicetify.showNotification(t("fileSaveError", err), true);
          return;
        }
        settings = s;
        save(settings);
        await render();
        update();
        Spicetify.PopupModal.hide();
        Spicetify.showNotification(t("saved"));
      });
    }

    build();
    Spicetify.PopupModal.display({ title: t("title"), content: el, isLarge: true });
  }

  const menuItem = new Spicetify.Menu.Item(t("menu"), false, openSettings, "home");
  menuItem.register();
  function updateMenuNames() {
    // Menu.Item is a ContextMenuV2.Item: its label is "children"
    try { menuItem.children = t("menu"); } catch {}
  }
  window.addEventListener("dre:lang", updateMenuNames);

  update();
  Spicetify.Platform.History.listen(update);
})();
