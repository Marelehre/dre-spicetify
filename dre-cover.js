// NAME: DRE Cover
// DESCRIPTION: Custom covers for songs, albums or all songs (right-click → "Change cover"). Only visible in your own Spotify client. English / Deutsch.
(function dreCover() {
  if (!(window.Spicetify && Spicetify.Platform && Spicetify.Player && Spicetify.ContextMenu && Spicetify.Menu && Spicetify.PopupModal && Spicetify.showNotification && Spicetify.GraphQL && Spicetify.GraphQL.Definitions && Spicetify.GraphQL.Definitions.getTrack && document.body)) {
    setTimeout(dreCover, 300);
    return;
  }

  // ---------- Language (shared with DRE Home) ----------
  const LANG_KEY = "dre:lang"; // "auto" | "en" | "de"
  const STRINGS = {
    en: {
      menuList: "Custom covers",
      ctxChange: "Change cover",
      ctxReset: "Reset cover",
      language: "Language",
      langAuto: "Automatic (Spotify language)",
      original: "Original",
      newCover: "New",
      appliesTo: "Applies to",
      onlyThisSong: "Only this song",
      wholeAlbum: (n) => `Whole album "${n}"`,
      wholeAlbumShort: "Whole album",
      source: "Source",
      srcUrl: "Link (URL)",
      srcFile: "Image from PC",
      imageUrl: "Image URL",
      file: "File",
      restore: "Restore original",
      save: "Save",
      edit: "Edit",
      remove: "Remove",
      selected: "Selected: ",
      storedImage: "The saved image will be used.",
      noImage: "No image selected yet.",
      urlTip: 'Tip: right-click an image in your browser → "Copy image address". GIFs work too.',
      editorTitle: (n) => `Change cover – ${n}`,
      infoError: (e) => "Couldn't load cover info: " + e,
      noCoverFound: "No cover found for this item.",
      restored: "Original cover restored",
      enterUrl: "Please enter an image URL.",
      chooseImage: "Please choose an image.",
      saved: "Cover saved",
      saveError: (e) => "Couldn't save the cover: " + e,
      globalTitle: "One cover for all songs",
      active: "Active",
      preview: "Preview",
      whereShow: "Where to show",
      everywhere: "Everywhere (all album covers)",
      nowPlaying: "Only for the playing song",
      globalHint: "Custom covers for single songs/albums take priority. Playlist and artist images stay unchanged.",
      singleTitle: "Covers for single songs/albums",
      globalSaved: "Cover for all songs saved",
      globalOff: "Cover for all songs turned off",
      saveFailed: (e) => "Saving failed: " + e,
      emptyList: 'No custom covers yet. Right-click a song or album → "Change cover".',
      noCustomCover: "This item has no custom cover.",
    },
    de: {
      menuList: "Eigene Cover",
      ctxChange: "Cover ändern",
      ctxReset: "Cover zurücksetzen",
      language: "Sprache",
      langAuto: "Automatisch (Spotify-Sprache)",
      original: "Original",
      newCover: "Neu",
      appliesTo: "Gilt für",
      onlyThisSong: "Nur dieses Lied",
      wholeAlbum: (n) => `Ganzes Album „${n}“`,
      wholeAlbumShort: "Ganzes Album",
      source: "Quelle",
      srcUrl: "Link (URL)",
      srcFile: "Bild vom PC",
      imageUrl: "Bild-URL",
      file: "Datei",
      restore: "Original wiederherstellen",
      save: "Speichern",
      edit: "Bearbeiten",
      remove: "Entfernen",
      selected: "Ausgewählt: ",
      storedImage: "Gespeichertes Bild wird verwendet.",
      noImage: "Noch kein Bild ausgewählt.",
      urlTip: "Tipp: Rechtsklick auf ein Bild im Browser → „Bildadresse kopieren“. GIFs gehen auch.",
      editorTitle: (n) => `Cover ändern – ${n}`,
      infoError: (e) => "Cover-Infos konnten nicht geladen werden: " + e,
      noCoverFound: "Für diesen Eintrag wurde kein Cover gefunden.",
      restored: "Original-Cover wiederhergestellt",
      enterUrl: "Bitte eine Bild-URL eingeben.",
      chooseImage: "Bitte ein Bild auswählen.",
      saved: "Cover gespeichert",
      saveError: (e) => "Cover konnte nicht gespeichert werden: " + e,
      globalTitle: "Ein Cover für alle Lieder",
      active: "Aktiv",
      preview: "Vorschau",
      whereShow: "Wo anzeigen",
      everywhere: "Überall (alle Album-Cover)",
      nowPlaying: "Nur beim laufenden Song",
      globalHint: "Eigene Cover für einzelne Songs/Alben haben Vorrang. Playlist- und Künstlerbilder bleiben unverändert.",
      singleTitle: "Cover für einzelne Songs/Alben",
      globalSaved: "Cover für alle Lieder gespeichert",
      globalOff: "Cover für alle Lieder deaktiviert",
      saveFailed: (e) => "Speichern fehlgeschlagen: " + e,
      emptyList: "Noch keine eigenen Cover. Rechtsklick auf einen Song oder ein Album → „Cover ändern“.",
      noCustomCover: "Dieser Eintrag hat kein eigenes Cover.",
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

  // ---------- Storage ----------
  // covers[key] = { scope: "track"|"album", hash, uri, name, source: "url"|"file", url }
  // key: track → track URI, album → "album:" + image hash
  const KEY = "dre-cover:covers";
  let covers = {};
  try { covers = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { covers = {}; }
  const saveCovers = () => localStorage.setItem(KEY, JSON.stringify(covers));

  // One cover for all songs: { enabled, scope: "everywhere"|"nowplaying", source: "url"|"file", url }
  const GKEY = "dre-cover:global";
  const GDEFAULTS = { enabled: false, scope: "everywhere", source: "url", url: "" };
  let globalCover = Object.assign({}, GDEFAULTS);
  try { globalCover = Object.assign({}, GDEFAULTS, JSON.parse(localStorage.getItem(GKEY) || "{}")); } catch {}
  const saveGlobal = () => localStorage.setItem(GKEY, JSON.stringify(globalCover));

  function db() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("dre-cover", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idb(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const tx = d.transaction("files", mode);
      const req = fn(tx.objectStore("files"));
      tx.oncomplete = () => res(req && req.result);
      tx.onerror = () => rej(tx.error);
    });
  }
  const putFile = (k, blob) => idb("readwrite", (s) => s.put(blob, k));
  const getFile = (k) => idb("readonly", (s) => s.get(k));
  const delFile = (k) => idb("readwrite", (s) => s.delete(k));

  // Resolved image URLs per key (object URLs for files)
  const resolved = new Map();
  async function resolveAll() {
    for (const u of resolved.values()) if (u.startsWith("blob:")) URL.revokeObjectURL(u);
    resolved.clear();
    for (const [k, c] of Object.entries(covers)) {
      if (c.source === "file") {
        const blob = await getFile(k).catch(() => null);
        if (blob) resolved.set(k, URL.createObjectURL(blob));
      } else if (c.url) {
        resolved.set(k, c.url);
      }
    }
    if (globalCover.enabled) {
      if (globalCover.source === "file") {
        const blob = await getFile("__global__").catch(() => null);
        if (blob) resolved.set("__global__", URL.createObjectURL(blob));
      } else if (globalCover.url) {
        resolved.set("__global__", globalCover.url);
      }
    }
  }

  // ---------- Helpers ----------
  // Album cover URLs: .../image/ab67616d<8-char size><24-char hash> or spotify:image:...
  const HASH_RE = /(?:\/image\/|spotify:image:)ab67616d[0-9a-f]{8}([0-9a-f]{24})/;
  const hashOf = (src) => { const m = HASH_RE.exec(src || ""); return m ? m[1] : null; };

  function currentTrack() {
    let item = Spicetify.Player.data && Spicetify.Player.data.item;
    if (!item) {
      const api = Spicetify.Platform.PlayerAPI;
      const st = api && api.getState && api.getState();
      item = st && st.item;
    }
    if (!item) return null;
    const img = (item.images && item.images[0] && item.images[0].url) || (item.metadata && item.metadata.image_url);
    return { uri: item.uri, hash: hashOf(img) };
  }

  // Read the track URI of a tracklist row from its React props
  function rowTrackUri(row) {
    const k = Object.keys(row).find((k) => k.startsWith("__reactFiber"));
    let f = k && row[k];
    for (let d = 0; f && d < 12; d++, f = f.return) {
      const p = f.memoizedProps;
      if (p && typeof p.uri === "string" && p.uri.startsWith("spotify:track:")) return p.uri;
    }
    return null;
  }

  const NOW_PLAYING_SEL = ".Root__now-playing-bar, .Root__right-sidebar, .main-nowPlayingWidget-coverArt, [data-testid='now-playing-widget'], [data-testid='cover-art-container'], .npv-main-container, #lyrics-cinema, .lyrics-lyricsContainer-LyricsContainer";

  // Which custom cover belongs to this <img>?
  function coverFor(img, origSrc) {
    const hash = hashOf(origSrc);
    if (!hash) return null;

    // 1) Per song: a row in a tracklist
    const row = img.closest('[role="row"]');
    if (row && row.closest(".Root__main-view")) {
      const uri = rowTrackUri(row);
      if (uri && covers[uri] && resolved.has(uri)) return resolved.get(uri);
    }
    // 2) Per song: the playing song (player bar, sidebar, fullscreen)
    if (img.closest(NOW_PLAYING_SEL)) {
      const cur = currentTrack();
      if (cur && covers[cur.uri] && resolved.has(cur.uri) && (!cur.hash || cur.hash === hash)) return resolved.get(cur.uri);
    }
    // 3) Whole album: everywhere this album cover shows up
    const ak = "album:" + hash;
    if (covers[ak] && resolved.has(ak)) return resolved.get(ak);
    // 4) One cover for all songs (song/album covers take priority)
    if (resolved.has("__global__")) {
      if (globalCover.scope === "everywhere" || img.closest(NOW_PLAYING_SEL)) return resolved.get("__global__");
    }
    return null;
  }

  function applyImg(img) {
    // If React set a new source, that is the new original
    if (img.dataset.dreApplied !== img.getAttribute("src")) {
      img.dataset.dreOrig = img.getAttribute("src") || "";
      img.dataset.dreOrigSet = img.getAttribute("srcset") || "";
      delete img.dataset.dreApplied;
    }
    const orig = img.dataset.dreOrig;
    const custom = coverFor(img, orig);
    if (custom) {
      if (img.getAttribute("src") !== custom) img.setAttribute("src", custom);
      if (img.getAttribute("srcset")) img.removeAttribute("srcset");
      img.dataset.dreApplied = custom;
      img.setAttribute("data-dre-cover", "");
    } else if (img.hasAttribute("data-dre-cover")) {
      // Cover was removed → put the original back
      img.removeAttribute("data-dre-cover");
      delete img.dataset.dreApplied;
      if (img.dataset.dreOrigSet) img.setAttribute("srcset", img.dataset.dreOrigSet);
      img.setAttribute("src", orig);
    }
  }

  function scanAll() {
    if (!resolved.size && !document.querySelector("img[data-dre-cover]")) return;
    document.querySelectorAll("img").forEach(applyImg);
  }

  // ---------- Watch the DOM ----------
  // Handled directly in the observer (not requestAnimationFrame): rAF doesn't run while the window is in the background.
  const pending = new Set();
  const queue = (img) => pending.add(img);
  new MutationObserver((muts) => {
    if (!resolved.size && !document.querySelector("img[data-dre-cover]")) return;
    for (const m of muts) {
      if (m.type === "attributes") {
        if (m.target.tagName === "IMG") queue(m.target);
      } else {
        m.addedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          if (n.tagName === "IMG") queue(n);
          else n.querySelectorAll && n.querySelectorAll("img").forEach(queue);
        });
      }
    }
    const list = [...pending]; pending.clear();
    for (const i of list) {
      if (!i.isConnected) continue;
      try { applyImg(i); } catch (e) { console.warn("[DRE Cover]", e); }
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["src", "srcset"] });

  Spicetify.Player.addEventListener("songchange", () => setTimeout(scanAll, 50));

  const style = document.createElement("style");
  style.textContent = `
    img[data-dre-cover] { object-fit: cover !important; }
    .dre-cover { display: flex; flex-direction: column; gap: 14px; min-width: 440px; }
    .dre-cover .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .dre-cover label { font-weight: 600; }
    .dre-cover input[type=text], .dre-cover select {
      flex: 1; max-width: 270px; padding: 6px 8px; border-radius: 4px;
      border: 1px solid var(--spice-button-disabled, #555);
      background: var(--spice-main-elevated, #242424); color: var(--spice-text, #fff); font: inherit;
    }
    .dre-cover .previews { display: flex; gap: 24px; justify-content: center; align-items: center; }
    .dre-cover .previews figure { margin: 0; text-align: center; font-size: 12px; opacity: .9; }
    .dre-cover .previews img { width: 150px; height: 150px; object-fit: cover; border-radius: 6px; background: #282828; display: block; margin-bottom: 6px; }
    .dre-cover .arrow { font-size: 28px; opacity: .6; }
    .dre-cover .hint { font-size: 12px; opacity: .7; }
    .dre-cover .hidden { display: none; }
    .dre-cover .btn {
      padding: 6px 14px; border-radius: 999px; border: none; cursor: pointer; font-weight: 700;
      background: var(--spice-main-elevated, #333); color: var(--spice-text, #fff);
    }
    .dre-cover .btn.primary { background: var(--spice-button, #1ed760); color: var(--spice-main, #000); }
    .dre-cover .list { display: flex; flex-direction: column; gap: 8px; max-height: 50vh; overflow: auto; }
    .dre-cover .item { display: flex; align-items: center; gap: 12px; }
    .dre-cover .item img { width: 48px; height: 48px; object-fit: cover; border-radius: 4px; }
    .dre-cover .item .t { flex: 1; min-width: 0; }
    .dre-cover .item .t div { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dre-cover .item .t small { opacity: .7; }
  `;
  document.head.appendChild(style);

  // ---------- Song/album info ----------
  async function fetchInfo(uri) {
    if (uri.startsWith("spotify:track:")) {
      const r = await Spicetify.GraphQL.Request(Spicetify.GraphQL.Definitions.getTrack, { uri });
      const tr = r && r.data && r.data.trackUnion;
      const album = tr && tr.albumOfTrack;
      const srcs = (album && album.coverArt && album.coverArt.sources) || [];
      const big = srcs.slice().sort((a, b) => (b.width || 0) - (a.width || 0))[0];
      return { name: (tr && tr.name) || "Song", albumName: (album && album.name) || "Album", image: big && big.url, hash: big && hashOf(big.url) };
    }
    const r = await Spicetify.GraphQL.Request(Spicetify.GraphQL.Definitions.getAlbum, { uri, locale: "", offset: 0, limit: 1 });
    const a = r && r.data && r.data.albumUnion;
    const srcs = (a && a.coverArt && a.coverArt.sources) || [];
    const big = srcs.slice().sort((x, y) => (y.width || 0) - (x.width || 0))[0];
    return { name: (a && a.name) || "Album", albumName: (a && a.name) || "Album", image: big && big.url, hash: big && hashOf(big.url) };
  }

  // Find an existing custom cover for a URI
  function existingKeyFor(uri, hash) {
    if (covers[uri]) return uri;
    if (hash && covers["album:" + hash]) return "album:" + hash;
    return null;
  }

  async function removeCover(key) {
    if (!covers[key]) return;
    const c = covers[key];
    delete covers[key];
    saveCovers();
    if (c.source === "file") await delFile(key).catch(() => {});
    await resolveAll();
    scanAll();
  }

  // ---------- Window: change cover ----------
  async function openEditor(uri) {
    let info;
    try { info = await fetchInfo(uri); }
    catch (e) { Spicetify.showNotification(t("infoError", e), true); return; }
    if (!info.hash) { Spicetify.showNotification(t("noCoverFound"), true); return; }

    const isTrack = uri.startsWith("spotify:track:");
    const existingKey = existingKeyFor(uri, info.hash);
    const existing = existingKey ? covers[existingKey] : null;
    const st = {
      scope: existing ? existing.scope : (isTrack ? "track" : "album"),
      source: existing ? existing.source : "url",
      url: existing && existing.source === "url" ? existing.url : "",
      file: null,
    };

    const el = document.createElement("div");
    el.className = "dre-cover";
    el.innerHTML = `
      <div class="previews">
        <figure><img id="c-old"><div>${t("original")}</div></figure>
        <div class="arrow">→</div>
        <figure><img id="c-new"><div>${t("newCover")}</div></figure>
      </div>
      <div class="row ${isTrack ? "" : "hidden"}">
        <label>${t("appliesTo")}</label>
        <select id="c-scope">
          <option value="track">${t("onlyThisSong")}</option>
          <option value="album"></option>
        </select>
      </div>
      <div class="row">
        <label>${t("source")}</label>
        <select id="c-source">
          <option value="url">${t("srcUrl")}</option>
          <option value="file">${t("srcFile")}</option>
        </select>
      </div>
      <div class="row" id="c-url-row">
        <label for="c-url">${t("imageUrl")}</label>
        <input type="text" id="c-url" placeholder="https://...">
      </div>
      <div class="row" id="c-file-row">
        <label>${t("file")}</label>
        <input type="file" id="c-file" accept="image/*">
      </div>
      <div class="hint" id="c-hint"></div>
      <div class="row" style="justify-content:flex-end">
        <button class="btn ${existing ? "" : "hidden"}" id="c-reset">${t("restore")}</button>
        <button class="btn primary" id="c-save">${t("save")}</button>
      </div>
    `;
    const $ = (id) => el.querySelector("#" + id);
    $("c-old").src = info.image || "";
    $("c-scope").options[1].textContent = t("wholeAlbum", info.albumName);

    let previewUrl = "";
    function setPreview(u) { $("c-new").src = u || info.image || ""; }
    function refresh() {
      $("c-scope").value = st.scope;
      $("c-source").value = st.source;
      $("c-url-row").classList.toggle("hidden", st.source !== "url");
      $("c-file-row").classList.toggle("hidden", st.source !== "file");
      $("c-url").value = st.url;
      if (st.source === "file") {
        $("c-hint").textContent = st.file ? t("selected") + st.file.name
          : (existing && existing.source === "file" ? t("storedImage") : t("noImage"));
      } else {
        $("c-hint").textContent = t("urlTip");
      }
    }
    // Preview of the existing custom cover
    if (existingKey && resolved.has(existingKey)) setPreview(resolved.get(existingKey)); else setPreview("");

    $("c-scope").addEventListener("change", (e) => (st.scope = e.target.value));
    $("c-source").addEventListener("change", (e) => { st.source = e.target.value; refresh(); });
    $("c-url").addEventListener("input", (e) => { st.url = e.target.value.trim(); setPreview(st.url); });
    $("c-file").addEventListener("change", (e) => {
      st.file = e.target.files[0] || null;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = st.file ? URL.createObjectURL(st.file) : "";
      setPreview(previewUrl);
      refresh();
    });
    $("c-reset").addEventListener("click", async () => {
      await removeCover(existingKey);
      Spicetify.PopupModal.hide();
      Spicetify.showNotification(t("restored"));
    });
    $("c-save").addEventListener("click", async () => {
      const key = st.scope === "track" ? uri : "album:" + info.hash;
      if (st.source === "url" && !st.url) { Spicetify.showNotification(t("enterUrl"), true); return; }
      const keepOldFile = st.source === "file" && !st.file && existing && existing.source === "file";
      if (st.source === "file" && !st.file && !keepOldFile) { Spicetify.showNotification(t("chooseImage"), true); return; }
      try {
        if (st.source === "file") {
          const blob = st.file || (await getFile(existingKey));
          await putFile(key, blob);
        }
        // Drop the old entry if the scope changed
        if (existingKey && existingKey !== key) {
          if (covers[existingKey].source === "file") await delFile(existingKey).catch(() => {});
          delete covers[existingKey];
        }
        if (st.source === "url" && existing && existing.source === "file" && existingKey === key) await delFile(key).catch(() => {});
        covers[key] = {
          scope: st.scope, hash: info.hash, uri,
          name: st.scope === "track" ? info.name : info.albumName,
          source: st.source, url: st.source === "url" ? st.url : "",
        };
        saveCovers();
        await resolveAll();
        scanAll();
        Spicetify.PopupModal.hide();
        Spicetify.showNotification(t("saved"));
      } catch (e) {
        Spicetify.showNotification(t("saveError", e), true);
      }
    });

    refresh();
    Spicetify.PopupModal.display({ title: t("editorTitle", info.name), content: el, isLarge: true });
  }

  // ---------- Window: all custom covers ----------
  function openList() {
    const el = document.createElement("div");
    el.className = "dre-cover";
    let gPreview = "";
    const g = Object.assign({}, globalCover, { file: null });

    // Builds the window in the current language; called again when the language changes.
    function build() {
      el.innerHTML = "";

      // --- Language ---
      const langEl = document.createElement("div");
      langEl.className = "row";
      langEl.innerHTML = `
        <label for="g-lang">${t("language")}</label>
        <select id="g-lang">
          <option value="auto">${t("langAuto")}</option>
          <option value="en">English</option>
          <option value="de">Deutsch</option>
        </select>`;
      langEl.querySelector("#g-lang").value = langSetting();
      langEl.querySelector("#g-lang").addEventListener("change", (e) => {
        localStorage.setItem(LANG_KEY, e.target.value);
        window.dispatchEvent(new Event("dre:lang"));
        build();
        Spicetify.PopupModal.display({ title: t("menuList"), content: el, isLarge: true });
      });

      // --- One cover for all songs ---
      const gEl = document.createElement("div");
      gEl.className = "dre-cover";
      gEl.innerHTML = `
        <h3 style="margin:0">${t("globalTitle")}</h3>
        <div class="row">
          <label for="g-enabled">${t("active")}</label>
          <input type="checkbox" id="g-enabled">
        </div>
        <div class="previews"><figure><img id="g-prev"><div>${t("preview")}</div></figure></div>
        <div class="row">
          <label>${t("whereShow")}</label>
          <select id="g-scope">
            <option value="everywhere">${t("everywhere")}</option>
            <option value="nowplaying">${t("nowPlaying")}</option>
          </select>
        </div>
        <div class="row">
          <label>${t("source")}</label>
          <select id="g-source">
            <option value="url">${t("srcUrl")}</option>
            <option value="file">${t("srcFile")}</option>
          </select>
        </div>
        <div class="row" id="g-url-row">
          <label for="g-url">${t("imageUrl")}</label>
          <input type="text" id="g-url" placeholder="https://...">
        </div>
        <div class="row" id="g-file-row">
          <label>${t("file")}</label>
          <input type="file" id="g-file" accept="image/*">
        </div>
        <div class="hint">${t("globalHint")}</div>
        <div class="row" style="justify-content:flex-end">
          <button class="btn primary" id="g-save">${t("save")}</button>
        </div>
        <hr style="width:100%;border:none;border-top:1px solid rgba(255,255,255,.15);margin:4px 0">
        <h3 style="margin:0">${t("singleTitle")}</h3>
      `;
      const $g = (id) => gEl.querySelector("#" + id);
      function gRefresh() {
        $g("g-enabled").checked = g.enabled;
        $g("g-scope").value = g.scope;
        $g("g-source").value = g.source;
        $g("g-url").value = g.url;
        $g("g-url-row").classList.toggle("hidden", g.source !== "url");
        $g("g-file-row").classList.toggle("hidden", g.source !== "file");
        const p = g.source === "file" ? (gPreview || (globalCover.source === "file" && resolved.get("__global__")) || "") : g.url;
        $g("g-prev").src = p || "";
      }
      // Preview of a saved image, even while turned off
      if (!gPreview && !resolved.has("__global__") && globalCover.source === "file") {
        getFile("__global__").then((b) => { if (b && !gPreview) { gPreview = URL.createObjectURL(b); gRefresh(); } }).catch(() => {});
      }
      $g("g-enabled").addEventListener("change", (e) => (g.enabled = e.target.checked));
      $g("g-scope").addEventListener("change", (e) => (g.scope = e.target.value));
      $g("g-source").addEventListener("change", (e) => { g.source = e.target.value; gRefresh(); });
      $g("g-url").addEventListener("input", (e) => { g.url = e.target.value.trim(); gRefresh(); });
      $g("g-file").addEventListener("change", (e) => {
        g.file = e.target.files[0] || null;
        if (g.file) gPreview = URL.createObjectURL(g.file);
        gRefresh();
      });
      $g("g-save").addEventListener("click", async () => {
        if (g.enabled && g.source === "url" && !g.url) { Spicetify.showNotification(t("enterUrl"), true); return; }
        try {
          if (g.source === "file") {
            if (g.file) await putFile("__global__", g.file);
            else if (g.enabled && !(await getFile("__global__"))) { Spicetify.showNotification(t("chooseImage"), true); return; }
          }
          globalCover = { enabled: g.enabled, scope: g.scope, source: g.source, url: g.url };
          saveGlobal();
          await resolveAll();
          scanAll();
          Spicetify.showNotification(g.enabled ? t("globalSaved") : t("globalOff"));
        } catch (e) {
          Spicetify.showNotification(t("saveFailed", e), true);
        }
      });
      gRefresh();

      // --- Covers for single songs/albums ---
      const listEl = document.createElement("div");
      listEl.className = "dre-cover";
      function render() {
        const entries = Object.entries(covers);
        if (!entries.length) { listEl.innerHTML = `<div class="hint">${t("emptyList")}</div>`; return; }
        listEl.innerHTML = `<div class="list"></div>`;
        const list = listEl.querySelector(".list");
        for (const [k, c] of entries) {
          const it = document.createElement("div");
          it.className = "item";
          it.innerHTML = `<img><div class="t"><div></div><small></small></div><button class="btn">${t("edit")}</button><button class="btn">${t("remove")}</button>`;
          it.querySelector("img").src = resolved.get(k) || "";
          it.querySelector(".t div").textContent = c.name || c.uri;
          it.querySelector("small").textContent = c.scope === "track" ? t("onlyThisSong") : t("wholeAlbumShort");
          const [edit, del] = it.querySelectorAll("button");
          edit.addEventListener("click", () => { Spicetify.PopupModal.hide(); setTimeout(() => openEditor(c.uri), 50); });
          del.addEventListener("click", async () => { await removeCover(k); render(); });
          list.appendChild(it);
        }
      }
      render();

      el.append(langEl, gEl, listEl);
    }

    build();
    Spicetify.PopupModal.display({ title: t("menuList"), content: el, isLarge: true });
  }

  // ---------- Menus ----------
  const isTrackOrAlbum = (uris) => uris.length === 1 && /^spotify:(track|album):/.test(uris[0]);
  const ctxChange = new Spicetify.ContextMenu.Item(t("ctxChange"), (uris) => openEditor(uris[0]), isTrackOrAlbum, "edit");
  const ctxReset = new Spicetify.ContextMenu.Item(t("ctxReset"), async (uris) => {
    let hash = null;
    if (!covers[uris[0]]) { try { hash = (await fetchInfo(uris[0])).hash; } catch {} }
    const k = existingKeyFor(uris[0], hash);
    if (k) { await removeCover(k); Spicetify.showNotification(t("restored")); }
    else Spicetify.showNotification(t("noCustomCover"));
  }, (uris) => isTrackOrAlbum(uris) && (!!covers[uris[0]] || Object.values(covers).some((c) => c.uri === uris[0])), "x");
  const menuList = new Spicetify.Menu.Item(t("menuList"), false, openList, "edit");
  ctxChange.register();
  ctxReset.register();
  menuList.register();

  // Rename menu entries when the language changes (event comes from either DRE extension)
  function updateMenuNames() {
    try {
      ctxChange.name = t("ctxChange");
      ctxReset.name = t("ctxReset");
      menuList.children = t("menuList"); // Menu.Item is a ContextMenuV2.Item: its label is "children"
    } catch {}
  }
  window.addEventListener("dre:lang", updateMenuNames);

  resolveAll().then(scanAll);
})();
