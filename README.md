# text-2-voice-4-mac

A tiny, fast text-to-speech web app with a macOS look and feel. Paste or type text, press play, and your Mac reads it aloud using its own built-in voices. It follows along by highlighting the current sentence and word.

- **No API keys, no cloud, no tracking.** Speech comes from your browser's `speechSynthesis`, which uses the voices installed on your Mac.
- **Tiny.** Plain HTML, CSS and JavaScript with no frameworks and no `node_modules`. It runs on `nginx:alpine` and uses about 5 MB of RAM.
- **Private.** Your text never leaves your computer. Settings are stored in your browser's `localStorage`.

## Quick start

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) on your Mac.

```bash
git clone https://github.com/<your-username>/text-2-voice-4-mac.git
cd text-2-voice-4-mac
make up          # or: docker compose up -d --build
```

Then open **http://localhost:48217**.

If port 48217 is already in use, pick another one:

```bash
PORT=9000 make up
```

| Command      | What it does                           |
| ------------ | -------------------------------------- |
| `make up`    | Build, start, and open the app         |
| `make down`  | Stop and remove the container          |
| `make logs`  | Follow the container logs              |
| `make open`  | Open the app in your browser           |

You can also skip Docker and open `src/index.html` directly in a browser. It's a static page.

## How to use it

1. Paste or type text into the editor. **Paste** reads from your clipboard, and **Clear** empties the editor.
2. Press **Play** (or `⌘ + Enter`). The text becomes a read-only view that highlights the current sentence and word.
3. Use ⏮ / ⏭ to skip by sentence, drag the progress bar to seek, or click any sentence to jump to it.
4. Press **Stop** (or `Esc`) to go back to editing.

The footer shows character and word counts and an estimated reading time.

### Keyboard shortcuts

| Shortcut      | Action                      |
| ------------- | --------------------------- |
| `⌘ + Enter`   | Play / Pause                |
| `Esc`         | Stop                        |
| `⌘ + ,`       | Open Voice & Speech settings |

### Voice & Speech settings

Click the ⚙︎ button or press `⌘ + ,`.

- **Voices.** Every voice installed on your Mac is listed, grouped by language. Each is marked *Local* or *Network*. You can search by name (try "Samantha" or "Daniel"), filter by language or show local voices only, and click **Test** next to any voice to hear it.
- **Speed** from 0.5× to 2.5×, with quick presets.
- **Pitch** from 0.5 to 2.0.
- **Volume** from 0% to 100%.
- **Appearance:** Auto (follows macOS), Light or Dark.
- **Reset to macOS Defaults** restores everything.

Your choices are remembered between visits.

## Getting better voices

macOS ships with higher-quality voices you can download for free:

**System Settings → Accessibility → Spoken Content → System Voice → Manage Voices…**

Reload the page afterwards and the new voices will show up in the list. Which voices are available also depends on your browser. Safari exposes the most, and Chrome and Edge also include some network voices.

## Project layout

```
├── Dockerfile          # nginx:alpine image serving src/
├── docker-compose.yml  # maps host port 48217 (override with PORT) to container port 80
├── nginx.conf          # small static-site config with gzip
├── Makefile            # up / down / logs / open
└── src/
    ├── index.html      # markup
    ├── style.css       # macOS-style theme (light + dark)
    ├── app.js          # speech, highlighting, settings
    └── icon.svg        # app icon and favicon
```

## Troubleshooting

- **No voices listed.** Wait a second or reload. Browsers load voices asynchronously. Make sure you're on `localhost` and that your browser supports the Web Speech API.
- **Port already allocated.** Another program is using 48217. Run `PORT=9000 make up`.
- **`⌘ + ,` opens browser preferences.** Some browsers reserve this shortcut. Use the ⚙︎ button instead.
- **Highlighting is sentence-level only.** Some voices (mostly network ones) don't report word boundaries, so only the sentence is highlighted.
- **Paste button does nothing.** Allow clipboard access when prompted, or click in the editor and press `⌘ + V`.

## License

Add a license of your choice (for example MIT) before publishing.
