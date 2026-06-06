import 'dotenv/config';
import express from 'express';
import { WebSocketServer } from 'ws';
import { exec } from 'child_process';
import { readFile } from 'fs/promises';
import sharp from 'sharp';
import { createCanvas, loadImage } from 'canvas';

const app = express();
const PORT = process.env.PORT || 3000;
const DISPLAY = process.env.DISPLAY || ':0';

// Config: screenshot rectangle (x, y, width, height)
const RECT = { x: 1920, y: 500, w: 800, h: 600 };
const FPS = process.env.FPS || 5;

let screenSize = { w: 1920, h: 1080 };
(function detectScreen() {
  exec(`xrandr --query`, { env: { ...process.env, DISPLAY } }, (err, stdout) => {
    if (err) return;
    let maxW = 0, maxH = 0;
    for (const line of stdout.split('\n')) {
      const m = line.match(/(\d+)x(\d+)\+(\d+)\+(\d+)/);
      if (m) {
        maxW = Math.max(maxW, +m[1] + +m[3]);
        maxH = Math.max(maxH, +m[2] + +m[4]);
      }
    }
    if (maxW && maxH) {
      screenSize = { w: maxW, h: maxH };
      console.log(`Virtual screen: ${maxW}x${maxH} on ${DISPLAY}`);
    }
  });
})();

app.use(express.static('public'));

const server = app.listen(PORT, () => {
  console.log(`Server: http://localhost:${PORT}`);
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  console.log('Client connected');
  let rect = { x: RECT.x, y: RECT.y, w: RECT.w, h: RECT.h };
  let center = { cx: RECT.x + RECT.w / 2, cy: RECT.y + RECT.h / 2, zoom: 1 };
  let clientSize = { w: 800, h: 600 };
  
  const interval = setInterval(async () => {
    if (rect.w === 0 || rect.h === 0) return;
    try {
      const cx = Math.min(rect.x, Math.max(0, screenSize.w - 1));
      const cy = Math.min(rect.y, Math.max(0, screenSize.h - 1));
      const cw = Math.max(1, Math.min(rect.w, screenSize.w - cx));
      const ch = Math.max(1, Math.min(rect.h, screenSize.h - cy));
      await new Promise((resolve, reject) => {
        exec(`scrot -a ${cx},${cy},${cw},${ch} -o /tmp/screenshot.jpg`, { env: { ...process.env, DISPLAY } }, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      
      const canvas = createCanvas(rect.w, rect.h);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, rect.w, rect.h);
      
      const img = await loadImage('/tmp/screenshot.jpg');
      ctx.drawImage(img, 0, 0);
      
      const buffer = canvas.toBuffer('image/jpeg');
      const resized = await sharp(buffer)
        .resize(clientSize.w, clientSize.h)
        .jpeg()
        .toBuffer();
      ws.send(resized);
    } catch (err) {
      console.error('Screenshot error:', err.message);
    }
  }, 1000 / FPS);

  ws.on('message', (data) => {
    const msg = JSON.parse(data);
    if (msg.click) {
      exec(`xdotool mousemove ${msg.click.x} ${msg.click.y} click 1`, { env: { ...process.env, DISPLAY } }, (err) => {
        if (err) console.error('Click error:', err.message);
      });
      return;
    }
    
    if (msg.w !== undefined) {
      clientSize.w = msg.w;
      clientSize.h = msg.h;
      ws.send('ack');
    }
    
    if (msg.cx !== undefined) {
      center.cx = msg.cx;
      center.cy = msg.cy;
      center.zoom = msg.zoom;
    }
    
    const screenW = Math.round(clientSize.w * center.zoom);
    const screenH = Math.round(clientSize.h * center.zoom);
    rect.w = Math.max(1, screenW);
    rect.h = Math.max(1, screenH);
    rect.x = Math.max(0, Math.round(center.cx - screenW / 2));
    rect.y = Math.max(0, Math.round(center.cy - screenH / 2));
  });

  ws.on('close', () => {
    console.log('Client disconnected');
    clearInterval(interval);
  });
});
