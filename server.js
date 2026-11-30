// Prevent EPIPE / broken pipe crashes when running in background/headless mode without a console
if (process.stdout && process.stdout.on) {
  process.stdout.on('error', (err) => {
    if (err.code === 'EPIPE') return;
  });
}
if (process.stderr && process.stderr.on) {
  process.stderr.on('error', (err) => {
    if (err.code === 'EPIPE') return;
  });
}

// Global safety crash guards
process.on('uncaughtException', (err) => {
  try {
    const fs = require('fs');
    fs.appendFileSync('crash.log', `[${new Date().toISOString()}] Uncaught: ${err.stack || err}\n`);
  } catch (_) {}
});

process.on('unhandledRejection', (reason) => {
  try {
    const fs = require('fs');
    fs.appendFileSync('crash.log', `[${new Date().toISOString()}] Rejection: ${reason}\n`);
  } catch (_) {}
});

const express = require('express');
const http = require('http');
const https = require('https');
const path = require('path');
const os = require('os');
const { WebSocketServer } = require('ws');
const qrcode = require('qrcode-terminal');
const { spawn } = require('child_process');
const fs = require('fs');
const selfsigned = require('selfsigned');
const dgram = require('dgram');
const next = require('next');

const dev = process.env.NODE_ENV !== 'production';
const nextApp = next({ dev, dir: __dirname });
const handle = nextApp.getRequestHandler();

// AudioRelay: PC Loopback Audio Socket (captures PC speakers and streams to phone)
const udpLoopbackSocket = dgram.createSocket('udp4');
const LOOPBACK_PORT = 50006;
const audioHttpClients = new Set();

// Unified WebSocket server attached to both HTTP and HTTPS via upgrade
const wss = new WebSocketServer({ noServer: true });

udpLoopbackSocket.on('error', (err) => {
  console.warn('[AudioRelay Loopback Socket Warning]', err.message);
});

udpLoopbackSocket.on('message', (pcmBuffer) => {
  // 1. Broadcast to HTTP audio stream clients (/audio_feed)
  for (const client of audioHttpClients) {
    try {
      client.write(pcmBuffer);
    } catch (_) {
      audioHttpClients.delete(client);
    }
  }

  // 2. Broadcast to active WebSocket AudioRelay listeners (Phone wireless headphones)
  for (const client of wss.clients) {
    if (client.readyState === 1 /* OPEN */ && client.isAudioRelayListener) {
      if (client.bufferedAmount > 32768) {
        // Drop packet if client buffer is congested to prevent WebSocket disconnect
        continue;
      }
      try {
        client.send(pcmBuffer, { binary: true });
      } catch (_) {}
    }
  }
});

try {
  udpLoopbackSocket.bind(LOOPBACK_PORT, '127.0.0.1', () => {
    console.log(`[AudioRelay] Listening for PC loopback audio on 127.0.0.1:${LOOPBACK_PORT}`);
  });
} catch (_) {}

const CONTROLLER_EXE = path.join(__dirname, 'bin', 'controller.exe');
const CERT_DIR = path.join(__dirname, '.cert');
const CERT_FILE = path.join(CERT_DIR, 'cert.pem');
const KEY_FILE = path.join(CERT_DIR, 'key.pem');

// Native C# Controller Process
let controllerProc = null;

function startController() {
  if (!fs.existsSync(CONTROLLER_EXE)) {
    console.error(`[Controller] ${CONTROLLER_EXE} not found!`);
    return;
  }

  controllerProc = spawn(CONTROLLER_EXE, [], {
    stdio: ['pipe', 'pipe', 'ignore'],
    windowsHide: true
  });

  console.log(`[Controller] Spawned native controller.exe (PID: ${controllerProc.pid})`);

  let stdoutBuf = '';
  controllerProc.stdout.on('data', (chunk) => {
    stdoutBuf += chunk.toString('utf8');
    const lines = stdoutBuf.split('\n');
    stdoutBuf = lines.pop();

    for (const line of lines) {
      if (line.startsWith('TEXTFOCUS')) {
        const parts = line.split(' ');
        let currentText = '';
        if (parts.length > 1 && parts[1]) {
          try {
            currentText = Buffer.from(parts[1], 'base64').toString('utf8');
          } catch (_) {}
        }
        const packet = JSON.stringify({ type: 'text_focus', text: currentText });
        for (const client of wss.clients) {
          if (client.readyState === 1 /* OPEN */) {
            try { client.send(packet); } catch (_) {}
          }
        }
      }
    }
  });

  controllerProc.on('exit', (code) => {
    console.warn(`[Controller] Process exited (code: ${code}). Restarting in 500ms...`);
    controllerProc = null;
    setTimeout(startController, 500);
  });

  controllerProc.on('error', (err) => {
    console.error('[Controller Error]', err.message || err);
  });
}

function sendNativeCommand(cmd) {
  if (controllerProc && controllerProc.stdin && !controllerProc.killed) {
    try {
      controllerProc.stdin.write(cmd + '\n');
    } catch (err) {
      console.error('[Controller Write Error]', err.message || err);
    }
  }
}

startController();

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;
const HTTPS_PORT = process.env.HTTPS_PORT || 3443;

// Enable Cross-Origin Resource Sharing (CORS)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// Ping endpoint for Local Wi-Fi Subnet Auto-Discovery
app.get('/api/ping', (req, res) => {
  const detectedIps = getLocalIpAddresses();
  const primaryIp = detectedIps.length > 0 ? detectedIps[0].address : 'localhost';
  res.json({
    app: 'WebRemoteMouse',
    status: 'ok',
    pcName: os.hostname(),
    ip: primaryIp,
    httpPort: PORT,
    httpsPort: HTTPS_PORT,
    timestamp: Date.now()
  });
});

// MJPEG Stream State for OBS / Webcam
let latestCameraFrame = null;
const cameraStreamClients = new Set();

function broadcastCameraFrame(frameBuffer) {
  latestCameraFrame = frameBuffer;
  for (const client of cameraStreamClients) {
    try {
      client.write(`--myboundary\r\nContent-Type: image/jpeg\r\nContent-Length: ${frameBuffer.length}\r\n\r\n`);
      client.write(frameBuffer);
      client.write('\r\n');
    } catch (_) {
      cameraStreamClients.delete(client);
    }
  }
  for (const ws of wss.clients) {
    if (ws.readyState === 1 && ws.isCameraViewer) {
      try { ws.send(frameBuffer, { binary: true }); } catch (_) {}
    }
  }
}

// MJPEG Video Stream endpoint
app.get('/video_feed', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'multipart/x-mixed-replace; boundary=myboundary',
    'Cache-Control': 'no-cache',
    'Connection': 'close',
    'Pragma': 'no-cache'
  });
  cameraStreamClients.add(res);
  req.on('close', () => cameraStreamClients.delete(res));
});

// Audio Loopback endpoint
app.get('/audio_feed', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'audio/wav',
    'Cache-Control': 'no-cache',
    'Connection': 'close'
  });
  audioHttpClients.add(res);
  req.on('close', () => audioHttpClients.delete(res));
});

// WebSocket message dispatcher
wss.on('error', (err) => {
  console.warn('[WSS Warning]', err.message);
});

wss.on('connection', (ws, req) => {
  const clientIp = req.socket.remoteAddress;
  console.log(`[WS] Client connected from ${clientIp}`);

  ws.on('error', (err) => {
    console.warn(`[WS Client Error from ${clientIp}]`, err.message);
  });

  // Send device info
  ws.send(JSON.stringify({
    type: 'device_info',
    pcName: os.hostname(),
    platform: 'win32'
  }));

  ws.on('message', (message, isBinary) => {
    // If incoming packet is raw audio PCM (binary) or raw JPEG (video frame)
    if (isBinary || (Buffer.isBuffer(message) && message.length > 0 && message[0] !== 0x7b /* '{' */)) {
      if (message.length > 3 && message[0] === 0xFF && message[1] === 0xD8) {
        broadcastCameraFrame(message);
        return;
      }
      // Send audio PCM directly to controller.exe via reliable OS stdin pipe
      sendNativeCommand('pcm ' + message.toString('base64'));
      return;
    }

    try {
      const data = JSON.parse(message.toString());
      if (data.type !== 'ping') {
        console.log(`[WS-MSG] Type: ${data.type}`, data);
      }

      switch (data.type) {
        case 'ping': {
          ws.send(JSON.stringify({ type: 'pong', time: Date.now() }));
          break;
        }

        case 'mouse_move':
        case 'move': {
          const dx = Math.round(Number(data.dx) || 0);
          const dy = Math.round(Number(data.dy) || 0);
          if (dx !== 0 || dy !== 0) {
            sendNativeCommand(`move ${dx} ${dy}`);
          }
          break;
        }

        case 'mouse_click':
        case 'click': {
          const button = (data.button || 'left').toLowerCase();
          sendNativeCommand(`click ${button}`);
          break;
        }

        case 'mouse_scroll':
        case 'scroll': {
          const dy = Number(data.dy) || 0;
          const direction = data.direction || (dy > 0 ? 'down' : 'up');
          const steps = Math.max(1, Math.min(250, Math.round(Math.abs(data.amount || dy || 1))));
          sendNativeCommand(`scroll ${direction} ${steps}`);
          break;
        }

        case 'keyboard_type': {
          if (typeof data.text === 'string' && data.text.length > 0) {
            const clean = data.text.replace(/\r/g, '');
            const lines = clean.split('\n');
            for (let i = 0; i < lines.length; i++) {
              if (lines[i].length > 0) {
                sendNativeCommand(`type ${lines[i]}`);
              }
              if (i < lines.length - 1) {
                sendNativeCommand('key Enter');
              }
            }
          }
          break;
        }

        case 'keyboard_key': {
          if (typeof data.key === 'string' && data.key.length > 0) {
            sendNativeCommand(`key ${data.key}`);
          }
          break;
        }

        case 'keyboard_combination': {
          if (Array.isArray(data.keys) && data.keys.length > 0) {
            sendNativeCommand(`combo ${data.keys.join('+')}`);
          }
          break;
        }

        case 'volume': {
          const action = (data.action || 'up').toLowerCase();
          sendNativeCommand(`vol ${action}`);
          break;
        }

        case 'media_control': {
          if (data.action) {
            sendNativeCommand(`media ${data.action}`);
          }
          break;
        }

        case 'presentation': {
          if (data.action) {
            sendNativeCommand(`presentation ${data.action}`);
          }
          break;
        }

        case 'start_pc_audio_stream': {
          ws.isAudioRelayListener = true;
          sendNativeCommand('loopback start');
          ws.send(JSON.stringify({ type: 'pc_audio_stream_status', streaming: true }));
          break;
        }

        case 'pc_audio_heartbeat': {
          ws.isAudioRelayListener = true;
          break;
        }

        case 'stop_pc_audio_stream': {
          ws.isAudioRelayListener = false;
          let hasActiveListener = false;
          for (const c of wss.clients) {
            if (c !== ws && c.readyState === 1 && c.isAudioRelayListener) {
              hasActiveListener = true;
              break;
            }
          }
          if (!hasActiveListener && audioHttpClients.size === 0) {
            sendNativeCommand('loopback stop');
          }
          ws.send(JSON.stringify({ type: 'pc_audio_stream_status', streaming: false }));
          break;
        }
      }
    } catch (_) {}
  });

  ws.on('close', () => {
    ws.isCameraViewer = false;
    ws.isAudioRelayListener = false;
    let hasActiveListener = false;
    for (const c of wss.clients) {
      if (c !== ws && c.readyState === 1 && c.isAudioRelayListener) {
        hasActiveListener = true;
        break;
      }
    }
    if (!hasActiveListener && audioHttpClients.size === 0) {
      sendNativeCommand('loopback stop');
    }
  });
});

// Handle WebSocket upgrade safely without conflicting with Next.js HMR
function handleUpgrade(req, socket, head) {
  try {
    const parsedUrl = new URL(req.url, 'http://localhost');
    // If request is Next.js internal HMR (/_next/webpack-hmr), let Next.js handle it
    if (parsedUrl.pathname.startsWith('/_next')) {
      return;
    }
    // Only handle dedicated /ws route to prevent clashing with Next.js page routes
    if (parsedUrl.pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
      return;
    }
  } catch (err) {
    try { socket.destroy(); } catch (_) {}
  }
}

// Create HTTP server
const httpServer = http.createServer(app);
httpServer.on('upgrade', handleUpgrade);

// Detect network interfaces
function getLocalIpAddresses() {
  const interfaces = os.networkInterfaces();
  const list = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        list.push({ name, address: iface.address });
      }
    }
  }

  function scoreAdapter(item) {
    let score = 0;
    const n = item.name.toLowerCase();
    if (n.includes('wi-fi') || n.includes('wlan') || n.includes('wireless')) score += 100;
    if (n.includes('ethernet') && !n.includes('vethernet')) score += 90;
    if (item.address.startsWith('192.168.')) score += 50;
    if (item.address.startsWith('10.')) score += 40;
    if (item.address.startsWith('172.') && !n.includes('vethernet') && !n.includes('warp')) score += 30;
    if (n.includes('vethernet') || n.includes('virtual') || n.includes('warp') || n.includes('wsl')) score -= 80;
    return score;
  }

  list.sort((a, b) => scoreAdapter(b) - scoreAdapter(a));
  return list;
}

// Generate or load cached SSL certificate for local HTTPS
async function getOrCreateCert(primaryIp) {
  try {
    if (!fs.existsSync(CERT_DIR)) {
      fs.mkdirSync(CERT_DIR, { recursive: true });
    }

    if (fs.existsSync(CERT_FILE) && fs.existsSync(KEY_FILE)) {
      return {
        cert: fs.readFileSync(CERT_FILE, 'utf8'),
        key: fs.readFileSync(KEY_FILE, 'utf8')
      };
    }

    const attrs = [{ name: 'commonName', value: primaryIp || 'localhost' }];
    const pems = await selfsigned.generate(attrs, {
      days: 365,
      keySize: 2048,
      algorithm: 'sha256'
    });

    fs.writeFileSync(CERT_FILE, pems.cert);
    fs.writeFileSync(KEY_FILE, pems.private);

    return { cert: pems.cert, key: pems.private };
  } catch (err) {
    console.error('[SSL Error] Failed to generate certificate:', err.message || err);
    return null;
  }
}

// Auto-Discovery: Broadcast current IP to local zero-conf cloud topic
function publishDiscovery(ip) {
  if (!ip || ip === 'localhost' || ip === '127.0.0.1') return;

  const cleanHost = os.hostname().toLowerCase().replace(/[^a-z0-9]/g, '');
  const topic = `remotemouse-${cleanHost}`;
  const payload = JSON.stringify({
    app: 'WebRemoteMouse',
    pcName: os.hostname(),
    ip: ip,
    httpPort: PORT,
    httpsPort: HTTPS_PORT,
    timestamp: Date.now()
  });

  try {
    const postReq = https.request(`https://ntfy.sh/${topic}/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Retain': '1'
      },
      timeout: 3500
    }, (res) => {
      res.resume();
      if (res.statusCode >= 200 && res.statusCode < 300) {
        console.log(`[Auto-Discovery] Broadcasted IP ${ip} on channel: ${topic}`);
      }
    });

    postReq.on('error', () => {});
    postReq.write(payload);
    postReq.end();
  } catch (_) {}
}

// Start Next.js App and HTTP/HTTPS servers
(async () => {
  try {
    console.log('[Next.js] Preparing application...');
    await nextApp.prepare();
    console.log('[Next.js] Application prepared successfully.');

    // Pass all other requests to Next.js handler
    app.all('*', (req, res) => {
      return handle(req, res);
    });

    const detectedIps = getLocalIpAddresses();
    const primaryIp = detectedIps.length > 0 ? detectedIps[0].address : 'localhost';
    const httpUrl = `http://${primaryIp}:${PORT}`;
    const httpsUrl = `https://${primaryIp}:${HTTPS_PORT}`;

    // Publish IP for instant auto-discovery
    publishDiscovery(primaryIp);
    setInterval(() => {
      const freshIps = getLocalIpAddresses();
      const curIp = freshIps.length > 0 ? freshIps[0].address : primaryIp;
      publishDiscovery(curIp);
    }, 45000);

    // Start HTTP server
    httpServer.listen(PORT, '0.0.0.0', () => {
      console.log('\n=============================================================');
      console.log('            NEXT.JS WEB REMOTE MOUSE SERVER                  ');
      console.log('=============================================================');
      console.log(`  Remote Mouse (HTTP):   ${httpUrl}`);
      console.log(`  Localhost (HTTP):      http://localhost:${PORT}`);
    });

    // Start HTTPS server for Air Mouse / Microphone permissions
    const sslCreds = await getOrCreateCert(primaryIp);
    if (sslCreds) {
      try {
        const httpsServer = https.createServer({ key: sslCreds.key, cert: sslCreds.cert }, app);
        httpsServer.on('upgrade', handleUpgrade);
        httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
          console.log(`  Remote Mouse (HTTPS):  ${httpsUrl}  [Required for Mic & Gyro]`);
          console.log('-------------------------------------------------------------');
          console.log('  Scan QR Code for Secure HTTPS (Enables Live Mic & Air Mouse):');
          console.log('  (On phone: tap "Advanced" -> "Proceed" to allow local cert)');
          console.log('-------------------------------------------------------------');
          qrcode.generate(httpsUrl, { small: true });
          console.log('-------------------------------------------------------------');
          console.log('  Server is running. Press Ctrl+C in this terminal to stop.\n');
        });
        httpsServer.on('error', (err) => {
          console.warn(`[HTTPS Warning] Could not start HTTPS on port ${HTTPS_PORT}: ${err.message}`);
          console.log('\n  Scan QR code for HTTP:');
          qrcode.generate(httpUrl, { small: true });
        });
      } catch (err) {
        console.warn('[HTTPS Warning] SSL setup error:', err.message);
      }
    } else {
      console.log('\n  Scan QR code for HTTP:');
      qrcode.generate(httpUrl, { small: true });
    }
  } catch (err) {
    console.error('[Startup Error]', err);
  }
})();
