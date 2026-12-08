// NAME: DRE Cover
// DESCRIPTION: Eigene Cover für Songs oder Alben (Rechtsklick → "Cover ändern"). Nur lokal in deinem Spotify sichtbar.
(function dreCover() {
  if (!(window.Spicetify && Spicetify.Platform && Spicetify.Player && Spicetify.ContextMenu && Spicetify.Menu && Spicetify.PopupModal && Spicetify.showNotification && Spicetify.GraphQL && Spicetify.GraphQL.Definitions && Spicetify.GraphQL.Definitions.getTrack && document.body)) {
    setTimeout(dreCover, 300);
    return;
  }

  // ---------- Speicher ----------
  // covers[key] = { scope: "track"|"album", hash, uri, name, source: "url"|"file", url }
  // key: track → Track-URI, album → "album:" + Bild-Hash
  const KEY = "dre-cover:covers";
  let covers = {};
  try { covers = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { covers = {}; }
  const saveCovers = () => localStorage.setItem(KEY, JSON.stringify(covers));

  // Ein Cover für alle Lieder: { enabled, scope: "everywhere"|"nowplaying", source: "url"|"file", url }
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

  // Fertige Bild-URLs pro Key (Object-URLs für Dateien)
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

  // ---------- Hilfen ----------
  // Album-Cover-URLs: .../image/ab67616d<8 Zeichen Größe><24 Zeichen Hash> oder spotify:image:...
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

  // Track-URI einer Tracklist-Zeile aus den React-Props lesen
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

  // Welches eigene Cover gehört zu diesem <img>?
  function coverFor(img, origSrc) {
    const hash = hashOf(origSrc);
    if (!hash) return null;

    // 1) Song-genau: Zeile in einer Tracklist
    const row = img.closest('[role="row"]');
    if (row && row.closest(".Root__main-view")) {
      const uri = rowTrackUri(row);
      if (uri && covers[uri] && resolved.has(uri)) return resolved.get(uri);
    }
    // 2) Song-genau: gerade laufender Song (Player unten, Seitenleiste, Vollbild)
    if (img.closest(NOW_PLAYING_SEL)) {
      const cur = currentTrack();
      if (cur && covers[cur.uri] && resolved.has(cur.uri) && (!cur.hash || cur.hash === hash)) return resolved.get(cur.uri);
    }
    // 3) Ganzes Album: überall, wo das Album-Cover vorkommt
    const ak = "album:" + hash;
    if (covers[ak] && resolved.has(ak)) return resolved.get(ak);
    // 4) Ein Cover für alle Lieder (eigene Song-/Album-Cover haben Vorrang)
    if (resolved.has("__global__")) {
      if (globalCover.scope === "everywhere" || img.closest(NOW_PLAYING_SEL)) return resolved.get("__global__");
    }
    return null;
  }

  function applyImg(img) {
    // Wenn React eine neue Quelle gesetzt hat, ist das das neue Original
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
      // Cover wurde entfernt → Original zurück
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

  // ---------- DOM beobachten ----------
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

  // ---------- Infos zu Song/Album holen ----------
  async function fetchInfo(uri) {
    if (uri.startsWith("spotify:track:")) {
      const r = await Spicetify.GraphQL.Request(Spicetify.GraphQL.Definitions.getTrack, { uri });
      const t = r && r.data && r.data.trackUnion;
      const album = t && t.albumOfTrack;
      const srcs = (album && album.coverArt && album.coverArt.sources) || [];
      const big = srcs.slice().sort((a, b) => (b.width || 0) - (a.width || 0))[0];
      return { name: (t && t.name) || "Song", albumName: (album && album.name) || "Album", image: big && big.url, hash: big && hashOf(big.url) };
    }
    const r = await Spicetify.GraphQL.Request(Spicetify.GraphQL.Definitions.getAlbum, { uri, locale: "", offset: 0, limit: 1 });
    const a = r && r.data && r.data.albumUnion;
    const srcs = (a && a.coverArt && a.coverArt.sources) || [];
    const big = srcs.slice().sort((x, y) => (y.width || 0) - (x.width || 0))[0];
    return { name: (a && a.name) || "Album", albumName: (a && a.name) || "Album", image: big && big.url, hash: big && hashOf(big.url) };
  }

  // Bestehendes eigenes Cover zu einer URI finden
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

  // ---------- Fenster: Cover ändern ----------
  async function openEditor(uri) {
    let info;
    try { info = await fetchInfo(uri); }
    catch (e) { Spicetify.showNotification("Cover-Infos konnten nicht geladen werden: " + e, true); return; }
    if (!info.hash) { Spicetify.showNotification("Für diesen Eintrag wurde kein Cover gefunden.", true); return; }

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
        <figure><img id="c-old"><div>Original</div></figure>
        <div class="arrow">→</div>
        <figure><img id="c-new"><div>Neu</div></figure>
      </div>
      <div class="row ${isTrack ? "" : "hidden"}">
        <label>Gilt für</label>
        <select id="c-scope">
          <option value="track">Nur dieses Lied</option>
          <option value="album"></option>
        </select>
      </div>
      <div class="row">
        <label>Quelle</label>
        <select id="c-source">
          <option value="url">Link (URL)</option>
          <option value="file">Bild vom PC</option>
        </select>
      </div>
      <div class="row" id="c-url-row">
        <label for="c-url">Bild-URL</label>
        <input type="text" id="c-url" placeholder="https://...">
      </div>
      <div class="row" id="c-file-row">
        <label>Datei</label>
        <input type="file" id="c-file" accept="image/*">
      </div>
      <div class="hint" id="c-hint"></div>
      <div class="row" style="justify-content:flex-end">
        <button class="btn ${existing ? "" : "hidden"}" id="c-reset">Original wiederherstellen</button>
        <button class="btn primary" id="c-save">Speichern</button>
      </div>
    `;
    const $ = (id) => el.querySelector("#" + id);
    $("c-old").src = info.image || "";
    $("c-scope").options[1].textContent = `Ganzes Album „${info.albumName}“`;

    let previewUrl = "";
    function setPreview(u) { $("c-new").src = u || info.image || ""; }
    function refresh() {
      $("c-scope").value = st.scope;
      $("c-source").value = st.source;
      $("c-url-row").classList.toggle("hidden", st.source !== "url");
      $("c-file-row").classList.toggle("hidden", st.source !== "file");
      $("c-url").value = st.url;
      if (st.source === "file") {
        $("c-hint").textContent = st.file ? "Ausgewählt: " + st.file.name
          : (existing && existing.source === "file" ? "Gespeichertes Bild wird verwendet." : "Noch kein Bild ausgewählt.");
      } else {
        $("c-hint").textContent = "Tipp: Rechtsklick auf ein Bild im Browser → „Bildadresse kopieren“. GIFs gehen auch.";
      }
    }
    // Vorschau des bestehenden eigenen Covers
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
      Spicetify.showNotification("Original-Cover wiederhergestellt");
    });
    $("c-save").addEventListener("click", async () => {
      const key = st.scope === "track" ? uri : "album:" + info.hash;
      if (st.source === "url" && !st.url) { Spicetify.showNotification("Bitte eine Bild-URL eingeben.", true); return; }
      const keepOldFile = st.source === "file" && !st.file && existing && existing.source === "file";
      if (st.source === "file" && !st.file && !keepOldFile) { Spicetify.showNotification("Bitte ein Bild auswählen.", true); return; }
      try {
        if (st.source === "file") {
          const blob = st.file || (await getFile(existingKey));
          await putFile(key, blob);
        }
        // Alten Eintrag entfernen, falls der Geltungsbereich gewechselt wurde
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
        Spicetify.showNotification("Cover gespeichert");
      } catch (e) {
        Spicetify.showNotification("Cover konnte nicht gespeichert werden: " + e, true);
      }
    });

    refresh();
    Spicetify.PopupModal.display({ title: `Cover ändern – ${info.name}`, content: el, isLarge: true });
  }

  // ---------- Fenster: Alle eigenen Cover ----------
  function openList() {
    const el = document.createElement("div");
    el.className = "dre-cover";

    // --- Abschnitt: Ein Cover für alle Lieder ---
    const g = Object.assign({}, globalCover, { file: null });
    const gEl = document.createElement("div");
    gEl.className = "dre-cover";
    gEl.innerHTML = `
      <h3 style="margin:0">Ein Cover für alle Lieder</h3>
      <div class="row">
        <label for="g-enabled">Aktiv</label>
        <input type="checkbox" id="g-enabled">
      </div>
      <div class="previews"><figure><img id="g-prev"><div>Vorschau</div></figure></div>
      <div class="row">
        <label>Wo anzeigen</label>
        <select id="g-scope">
          <option value="everywhere">Überall (alle Album-Cover)</option>
          <option value="nowplaying">Nur beim laufenden Song</option>
        </select>
      </div>
      <div class="row">
        <label>Quelle</label>
        <select id="g-source">
          <option value="url">Link (URL)</option>
          <option value="file">Bild vom PC</option>
        </select>
      </div>
      <div class="row" id="g-url-row">
        <label for="g-url">Bild-URL</label>
        <input type="text" id="g-url" placeholder="https://...">
      </div>
      <div class="row" id="g-file-row">
        <label>Datei</label>
        <input type="file" id="g-file" accept="image/*">
      </div>
      <div class="hint">Eigene Cover für einzelne Songs/Alben haben Vorrang. Playlist- und Künstlerbilder bleiben unverändert.</div>
      <div class="row" style="justify-content:flex-end">
        <button class="btn primary" id="g-save">Speichern</button>
      </div>
      <hr style="width:100%;border:none;border-top:1px solid rgba(255,255,255,.15);margin:4px 0">
      <h3 style="margin:0">Cover für einzelne Songs/Alben</h3>
    `;
    const $g = (id) => gEl.querySelector("#" + id);
    let gPreview = "";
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
    // Vorschau eines gespeicherten Bildes, auch wenn gerade deaktiviert
    if (!resolved.has("__global__") && globalCover.source === "file") {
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
      if (g.enabled && g.source === "url" && !g.url) { Spicetify.showNotification("Bitte eine Bild-URL eingeben.", true); return; }
      try {
        if (g.source === "file") {
          if (g.file) await putFile("__global__", g.file);
          else if (g.enabled && !(await getFile("__global__"))) { Spicetify.showNotification("Bitte ein Bild auswählen.", true); return; }
        }
        globalCover = { enabled: g.enabled, scope: g.scope, source: g.source, url: g.url };
        saveGlobal();
        await resolveAll();
        scanAll();
        Spicetify.showNotification(g.enabled ? "Cover für alle Lieder gespeichert" : "Cover für alle Lieder deaktiviert");
      } catch (e) {
        Spicetify.showNotification("Speichern fehlgeschlagen: " + e, true);
      }
    });
    gRefresh();

    const listEl = document.createElement("div");
    listEl.className = "dre-cover";
    el.append(gEl, listEl);

    function render() {
      const entries = Object.entries(covers);
      if (!entries.length) { listEl.innerHTML = `<div class="hint">Noch keine eigenen Cover. Rechtsklick auf einen Song oder ein Album → „Cover ändern“.</div>`; return; }
      listEl.innerHTML = `<div class="list"></div>`;
      const list = listEl.querySelector(".list");
      for (const [k, c] of entries) {
        const it = document.createElement("div");
        it.className = "item";
        it.innerHTML = `<img><div class="t"><div></div><small></small></div><button class="btn">Bearbeiten</button><button class="btn">Entfernen</button>`;
        it.querySelector("img").src = resolved.get(k) || "";
        it.querySelector(".t div").textContent = c.name || c.uri;
        it.querySelector("small").textContent = c.scope === "track" ? "Nur dieses Lied" : "Ganzes Album";
        const [edit, del] = it.querySelectorAll("button");
        edit.addEventListener("click", () => { Spicetify.PopupModal.hide(); setTimeout(() => openEditor(c.uri), 50); });
        del.addEventListener("click", async () => { await removeCover(k); render(); });
        list.appendChild(it);
      }
    }
    render();
    Spicetify.PopupModal.display({ title: "Eigene Cover", content: el, isLarge: true });
  }

  // ---------- Menüs ----------
  const isTrackOrAlbum = (uris) => uris.length === 1 && /^spotify:(track|album):/.test(uris[0]);
  new Spicetify.ContextMenu.Item("Cover ändern", (uris) => openEditor(uris[0]), isTrackOrAlbum, "edit").register();
  new Spicetify.ContextMenu.Item("Cover zurücksetzen", async (uris) => {
    let hash = null;
    if (!covers[uris[0]]) { try { hash = (await fetchInfo(uris[0])).hash; } catch {} }
    const k = existingKeyFor(uris[0], hash);
    if (k) { await removeCover(k); Spicetify.showNotification("Original-Cover wiederhergestellt"); }
    else Spicetify.showNotification("Dieser Eintrag hat kein eigenes Cover.");
  }, (uris) => isTrackOrAlbum(uris) && (!!covers[uris[0]] || Object.values(covers).some((c) => c.uri === uris[0])), "x").register();
  new Spicetify.Menu.Item("Eigene Cover", false, openList, "edit").register();

  resolveAll().then(scanAll);
})();
