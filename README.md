# Pureview

A simple real-time screenshot server and browser viewer. Pan, zoom, and click your desktop from any browser on your local network.

## ⚠️ Security Warning

**This is intended for use on your home/local network ONLY. DO NOT expose this to the internet.** There is no authentication, encryption, or access control. Anyone who can reach the server can see your screen and send clicks to your desktop.

## Requirements

- Linux with X11
- `scrot` (screenshot tool)
- `xrandr` (display detection)
- `xdotool` (click forwarding)
- Node.js 18+

## Setup

```bash
npm install
cp .env.example .env  # edit if needed
npm start
```

Then open `http://<your-machine-ip>:3000` in a browser.

## Configuration

Edit `.env`:

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT`   | `3000`  | Server port |
| `FPS`    | `5`     | Capture framerate |

## Controls

- **Drag** — pan the view
- **Scroll wheel** — zoom in/out
- **Pinch** (touch) — zoom
- **Double-tap** (touch) — click through to desktop
- **⛶ button** — toggle fullscreen + wake lock

## License

MIT
