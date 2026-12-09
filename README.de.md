# DRE Spicetify

[English](README.md) | **Deutsch**

Zwei [Spicetify](https://spicetify.app)-Extensions für den Spotify-Desktop-Client. Auf **Englisch** und **Deutsch** verfügbar.

## Extensions

### `dre-home.js` – DRE Home
Ersetzt die Startseite (die Empfehlungen) durch eigenen Inhalt. Bibliothek, Playlists, Suche und Einstellungen funktionieren weiter normal.

- **Text, Bild oder Video** statt der Empfehlungen
- Text: eigener Inhalt, Größe, Farbe
- Bild/Video: per URL oder Datei vom PC (wird lokal in IndexedDB gespeichert)
- Zoom und Position, „Ausfüllen“ oder „Ganz anzeigen“, Video stumm/mit Ton, Text optional darüber
- Einstellungen: Profilmenü → **DRE Home**

> Videos müssen **WebM (VP9/VP8) oder AV1** sein – Spotifys Chromium kann kein H.264/MP4 abspielen.
> Umwandeln z. B. mit:
> ```
> ffmpeg -i video.mp4 -c:v libvpx-vp9 -crf 32 -b:v 0 -row-mt 1 -cpu-used 4 -c:a libopus video.webm
> ```

### `dre-cover.js` – DRE Cover
Eigene Cover für Songs und Alben – nur lokal in deinem Client sichtbar.

- Rechtsklick auf Song oder Album → **Cover ändern** / **Cover zurücksetzen**
- Gilt für **nur dieses Lied** (Player, „Läuft gerade“, Tracklist-Zeilen) oder **das ganze Album** (überall)
- **Ein Cover für alle Lieder**: überall oder nur beim laufenden Song; einzelne Song-/Album-Cover haben Vorrang
- Bild per URL oder Datei vom PC (GIFs gehen auch)
- Übersicht und Einstellungen: Profilmenü → **Eigene Cover**

Playlist-Collagen, Künstlerbilder und Profilbilder werden nicht verändert. Andere Apps (Discord, Windows-Medienanzeige) sehen weiterhin das Original.

## Sprache

Beide Extensions teilen sich eine Spracheinstellung: **Automatisch** (richtet sich nach Spotify: Deutsch, wenn Spotify auf Deutsch ist, sonst Englisch), **English** oder **Deutsch**. Ändern kannst du sie im Fenster **DRE Home** oder **Eigene Cover**. Menüeinträge wechseln sofort; falls einer hängt, Spotify neu starten.

## Installation

1. Dateien in den Spicetify-Extensions-Ordner kopieren
   (Windows: `%APPDATA%\spicetify\Extensions`)
2. Aktivieren und anwenden:
   ```
   spicetify config extensions dre-home.js
   spicetify config extensions dre-cover.js
   spicetify apply
   ```

Deaktivieren: `spicetify config extensions dre-home.js-` bzw. `dre-cover.js-`, danach `spicetify apply`.

## Lizenz

[MIT](LICENSE)
