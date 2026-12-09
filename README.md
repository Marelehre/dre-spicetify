# DRE Spicetify

**English** | [Deutsch](README.de.md)

Two [Spicetify](https://spicetify.app) extensions for the Spotify desktop client. Available in **English** and **German**.

## Extensions

### `dre-home.js` – DRE Home
Replaces the home page (the recommendations) with your own content. Your library, playlists, search and settings keep working as usual.

- **Text, image or video** instead of the recommendations
- Text: your own content, size, color
- Image/video: via URL or a file from your PC (stored locally in IndexedDB)
- Zoom and position, "Fill" or "Show all", muted video or with sound, optional text on top
- Settings: profile menu → **DRE Home**

> Videos must be **WebM (VP9/VP8) or AV1**. Spotify's built-in Chromium can't play H.264/MP4.
> Convert e.g. with:
> ```
> ffmpeg -i video.mp4 -c:v libvpx-vp9 -crf 32 -b:v 0 -row-mt 1 -cpu-used 4 -c:a libopus video.webm
> ```

### `dre-cover.js` – DRE Cover
Custom covers for songs and albums. Only visible in your own client.

- Right-click a song or album → **Change cover** / **Reset cover**
- Applies to **only this song** (player bar, "Now playing", tracklist rows) or **the whole album** (everywhere)
- **One cover for all songs**: everywhere or only for the playing song; covers for single songs/albums take priority
- Image via URL or a file from your PC (GIFs work too)
- Overview and settings: profile menu → **Custom covers**

Playlist collages, artist images and profile pictures are not changed. Other apps (Discord, the Windows media overlay) still see the original cover.

## Language

Both extensions share one language setting: **Automatic** (follows Spotify's language: German if Spotify is in German, otherwise English), **English** or **Deutsch**. Change it in the **DRE Home** or **Custom covers** window. Menu entries switch right away; if one doesn't, restart Spotify.

## Installation

1. Copy the files into your Spicetify extensions folder
   (Windows: `%APPDATA%\spicetify\Extensions`)
2. Enable and apply:
   ```
   spicetify config extensions dre-home.js
   spicetify config extensions dre-cover.js
   spicetify apply
   ```

To disable: `spicetify config extensions dre-home.js-` or `dre-cover.js-`, then `spicetify apply`.

## License

[MIT](LICENSE)
