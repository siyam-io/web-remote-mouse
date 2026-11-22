/**
 * connection.js - WebSocket Connection & Packet Dispatcher
 * With Automatic Wi-Fi Sub-IP Scanner & Instant Zero-Config Auto-Start
 */
(function (window) {
  'use strict';

  const statusBadge = document.getElementById('status-badge');
  const statusText = document.getElementById('status-text');
  const wifiCurrentIpBadge = document.getElementById('wifi-current-ip');

  let activeHost = localStorage.getItem('mouse_last_server_ip') || window.location.hostname || 'localhost';
  let activePort = window.location.port || (window.location.protocol === 'https:' ? '3443' : '3000');

  function getWsUrl(host = activeHost, port = activePort) {
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const hostWithPort = port ? `${host}:${port}` : host;
    return `${wsProto}//${hostWithPort}/ws`;
  }

  let ws = null;
  let reconnectTimer = null;
  let reconnectAttempts = 0;
  let isDiscovering = false;
  let lastDiscoveryTime = 0;
  let heartbeatTimer = null;
  let lastPongTime = Date.now();
  let initialCheckTimer = null;

  function updateIpBadges(ip) {
    if (wifiCurrentIpBadge) {
      wifiCurrentIpBadge.textContent = ip || activeHost;
    }
  }

  function startHeartbeat() {
    stopHeartbeat();
    lastPongTime = Date.now();
    heartbeatTimer = setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        // If server hasn't answered for 9 seconds (e.g. mobile was sleeping), force reconnect
        if (Date.now() - lastPongTime > 9000) {
          console.warn('[Heartbeat] Connection dead or sleeping. Reconnecting...');
          try { ws.close(); } catch (_) {}
          return;
        }
        try { ws.send(JSON.stringify({ type: 'ping' })); } catch (_) {}
      }
    }, 3500);
  }

  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  function onWake() {
    if (document.visibilityState === 'visible') {
      if (window.AppState && window.AppState.requestWakeLock) {
        window.AppState.requestWakeLock();
      }
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        console.log('[Connection] Phone woke up. Reconnecting immediately...');
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        connect();
        // If still disconnected after 1s, scan Wi-Fi sub-IPs
        setTimeout(() => {
          if (!ws || ws.readyState !== WebSocket.OPEN) {
            autoDiscoverWifiSubnet();
          }
        }, 1000);
      } else {
        try { ws.send(JSON.stringify({ type: 'ping' })); } catch (_) {
          connect();
        }
      }
    }
  }

  document.addEventListener('visibilitychange', onWake);
  window.addEventListener('focus', onWake);
  window.addEventListener('pageshow', onWake);
  window.addEventListener('online', onWake);

  const jsonListeners = new Set();
  const binaryListeners = new Set();

  function showToast(msg, duration = 3000) {
    let toast = document.getElementById('discovery-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'discovery-toast';
      toast.className = 'discovery-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.display = 'flex';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.style.display = 'none';
    }, duration);
  }

  function updateStatus(connected) {
    if (statusBadge && statusText) {
      if (connected) {
        statusBadge.classList.add('connected');
        statusText.textContent = 'Connected';
        reconnectAttempts = 0;
        isDiscovering = false;
        updateIpBadges(activeHost);
      } else {
        statusBadge.classList.remove('connected');
        statusText.textContent = isDiscovering ? 'Scanning Sub-IPs...' : 'Reconnecting...';
      }
    }
  }

  // Make status badge interactive: tapping it triggers instant Wi-Fi subnet scan
  if (statusBadge) {
    statusBadge.style.cursor = 'pointer';
    statusBadge.title = 'Click to scan Wi-Fi sub-IPs for PC';
    statusBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      showToast('🔍 Scanning Wi-Fi sub-IPs for PC...', 2500);
      autoDiscoverWifiSubnet(true);
    });
  }

  /**
   * Extract Client Device's Local Wi-Fi IP address using WebRTC ICE candidate gathering
   */
  function getClientWifiIp() {
    return new Promise((resolve) => {
      try {
        const RTCPC = window.RTCPeerConnection || window.webkitRTCPeerConnection || window.mozRTCPeerConnection;
        if (!RTCPC) return resolve(null);
        const pc = new RTCPC({ iceServers: [] });
        pc.createDataChannel('discovery');
        let resolved = false;

        pc.onicecandidate = (e) => {
          if (!e || !e.candidate || !e.candidate.candidate) return;
          const candidate = e.candidate.candidate;
          // Match private IPv4 addresses (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
          const match = candidate.match(/\b((?:192\.168|10\.\d+|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+)\b/);
          if (match && !resolved) {
            resolved = true;
            resolve(match[1]);
            try { pc.close(); } catch (_) {}
          }
        };

        pc.createOffer().then((offer) => pc.setLocalDescription(offer)).catch(() => resolve(null));

        setTimeout(() => {
          if (!resolved) {
            resolve(null);
            try { pc.close(); } catch (_) {}
          }
        }, 700);
      } catch (_) {
        resolve(null);
      }
    });
  }

  /**
   * Ping a single Sub-IP to check if WebRemoteMouse server is running
   */
  async function pingSubIp(targetIp, port, abortSignal) {
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    const url = `${protocol}//${targetIp}:${port}/api/ping`;

    const localController = new AbortController();
    const timeoutTimer = setTimeout(() => localController.abort(), 650);

    // If global abort fires because another IP won, abort immediately
    if (abortSignal) {
      abortSignal.addEventListener('abort', () => {
        clearTimeout(timeoutTimer);
        localController.abort();
      });
    }

    try {
      const res = await fetch(url, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-store',
        signal: localController.signal
      });
      clearTimeout(timeoutTimer);
      if (res.ok) {
        const data = await res.json();
        if (data && data.app === 'WebRemoteMouse') {
          return { ip: targetIp, port, data };
        }
      }
    } catch (_) {
      clearTimeout(timeoutTimer);
    }
    return null;
  }

  /**
   * Probe list of Sub-IPs with controlled concurrency
   */
  async function probeIpList(ipList, port, globalController) {
    const concurrency = 14;
    let index = 0;

    return new Promise((resolve) => {
      let isDone = false;
      let activeWorkers = 0;

      function next() {
        if (isDone || globalController.signal.aborted) return;
        if (index >= ipList.length) {
          if (activeWorkers === 0 && !isDone) {
            resolve(null);
          }
          return;
        }

        const targetIp = ipList[index++];
        activeWorkers++;

        pingSubIp(targetIp, port, globalController.signal).then((result) => {
          activeWorkers--;
          if (result && !isDone) {
            isDone = true;
            globalController.abort(); // Cancel all other pending requests
            resolve(result);
            return;
          }
          next();
        });
      }

      for (let i = 0; i < concurrency && i < ipList.length; i++) {
        next();
      }
    });
  }

  /**
   * Wi-Fi Sub-IP Auto-Discovery Engine
   * 1. Detects connected Wi-Fi IP and subnets
   * 2. Probes sub-IPs (1 to 254) in smart prioritized batches
   * 3. Finds correct PC IP and automatically connects/starts the app
   */
  async function autoDiscoverWifiSubnet(force = false) {
    const now = Date.now();
    if (isDiscovering || (!force && now - lastDiscoveryTime < 4500)) return;
    isDiscovering = true;
    lastDiscoveryTime = now;

    if (statusText) statusText.textContent = 'Scanning Sub-IPs...';
    showToast('🔍 Scanning connected Wi-Fi sub-IPs for PC...');

    try {
      // Step 1: Detect Client Wi-Fi IP
      const clientWifiIp = await getClientWifiIp();
      const candidateSubnets = new Set();

      if (clientWifiIp && clientWifiIp.includes('.')) {
        const detectedSubnet = clientWifiIp.substring(0, clientWifiIp.lastIndexOf('.'));
        candidateSubnets.add(detectedSubnet);
        console.log(`[Discovery] Client Wi-Fi IP detected: ${clientWifiIp} (Subnet: ${detectedSubnet})`);
      }

      const lastKnownIp = localStorage.getItem('mouse_last_server_ip');
      if (lastKnownIp && /^[0-9.]+$/.test(lastKnownIp)) {
        candidateSubnets.add(lastKnownIp.substring(0, lastKnownIp.lastIndexOf('.')));
      }

      if (window.location.hostname && /^[0-9.]+$/.test(window.location.hostname)) {
        candidateSubnets.add(window.location.hostname.substring(0, window.location.hostname.lastIndexOf('.')));
      }

      // Add common home router / hotspot subnets as fallback
      ['192.168.0', '192.168.1', '192.168.137', '192.168.43', '172.20.10', '192.168.31', '10.0.0'].forEach((s) => {
        candidateSubnets.add(s);
      });

      const port = activePort || (window.location.protocol === 'https:' ? '3443' : '3000');
      let foundServer = null;

      // Step 2: Probe each candidate subnet
      for (const subnet of candidateSubnets) {
        if (foundServer) break;

        // Build prioritized Sub-IP list for this subnet
        const highPriority = [];
        const mediumPriority = [];
        const lowPriority = [];

        // 1. Check last known IP or current host first
        if (lastKnownIp && lastKnownIp.startsWith(subnet + '.')) highPriority.push(lastKnownIp);
        if (window.location.hostname && window.location.hostname.startsWith(subnet + '.')) {
          if (!highPriority.includes(window.location.hostname)) highPriority.push(window.location.hostname);
        }

        // 2. Common router DHCP hot ranges (100-135)
        for (let i = 100; i <= 135; i++) {
          const ip = `${subnet}.${i}`;
          if (!highPriority.includes(ip)) highPriority.push(ip);
        }

        // 3. Low/static range (2-30) and gateway (1)
        for (let i = 2; i <= 30; i++) {
          const ip = `${subnet}.${i}`;
          if (!highPriority.includes(ip)) highPriority.push(ip);
        }
        highPriority.push(`${subnet}.1`);

        // 4. Medium priority range (31-99, 136-180)
        for (let i = 31; i <= 99; i++) mediumPriority.push(`${subnet}.${i}`);
        for (let i = 136; i <= 180; i++) mediumPriority.push(`${subnet}.${i}`);

        // 5. Remaining range (181-254)
        for (let i = 181; i <= 254; i++) lowPriority.push(`${subnet}.${i}`);

        // Probe Priority 1
        const globalController = new AbortController();
        foundServer = await probeIpList(highPriority, port, globalController);

        // If not found in Priority 1, probe Priority 2
        if (!foundServer) {
          const midController = new AbortController();
          foundServer = await probeIpList(mediumPriority, port, midController);
        }
      }

      // Step 3: Handle Result & Auto-Start
      if (foundServer && foundServer.ip) {
        const foundIp = foundServer.ip;
        const pcName = foundServer.data.pcName || 'PC';
        console.log(`[Discovery] ✨ Found PC "${pcName}" at ${foundIp}! Auto-starting...`);

        localStorage.setItem('mouse_last_server_ip', foundIp);
        activeHost = foundIp;
        updateIpBadges(foundIp);

        // Auto-connect WebSocket immediately so app is functional right away
        connect(foundIp);

        if (window.location.hostname !== foundIp && window.location.hostname !== 'localhost') {
          showToast(`✨ Found PC at ${foundIp}! Auto-starting app...`, 3000);
          setTimeout(() => {
            const portPart = activePort ? `:${activePort}` : '';
            const newUrl = `${window.location.protocol}//${foundIp}${portPart}${window.location.pathname}${window.location.search}`;
            window.location.replace(newUrl);
          }, 600);
        } else {
          showToast(`✨ Connected to PC (${foundIp})!`, 2500);
        }
        isDiscovering = false;
        return;
      }
    } catch (err) {
      console.warn('[Discovery Error]', err);
    }

    isDiscovering = false;
    if (statusText) statusText.textContent = 'Reconnecting...';
  }

  function scheduleReconnect() {
    if (!reconnectTimer) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, 1500);
    }
  }

  function connect(overrideHost = null) {
    if (overrideHost) {
      activeHost = overrideHost;
      localStorage.setItem('mouse_last_server_ip', overrideHost);
      updateIpBadges(overrideHost);
    }

    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      if (!overrideHost) return;
      try { ws.close(); } catch (_) {}
    }

    const currentWsUrl = getWsUrl(activeHost, activePort);

    try {
      ws = new WebSocket(currentWsUrl);
      ws.binaryType = 'arraybuffer';

      ws.onmessage = (event) => {
        if (typeof event.data === 'string') {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'pong') {
              lastPongTime = Date.now();
              return;
            }
            for (const fn of jsonListeners) fn(data);
          } catch (_) {}
        } else {
          for (const fn of binaryListeners) fn(event.data);
        }
      };

      ws.onopen = () => {
        if (initialCheckTimer) {
          clearTimeout(initialCheckTimer);
          initialCheckTimer = null;
        }
        updateStatus(true);
        startHeartbeat();
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
      };

      ws.onclose = () => {
        updateStatus(false);
        stopHeartbeat();
        reconnectAttempts++;
        if (reconnectAttempts === 1) {
          // Immediately trigger Wi-Fi sub-IP scan on first disconnect
          autoDiscoverWifiSubnet();
        }
        scheduleReconnect();
      };

      ws.onerror = () => {
        updateStatus(false);
        stopHeartbeat();
        reconnectAttempts++;
        if (reconnectAttempts === 1) {
          // Immediately trigger Wi-Fi sub-IP scan on error
          autoDiscoverWifiSubnet();
        }
        try { ws.close(); } catch (_) {}
      };
    } catch (_) {
      updateStatus(false);
      stopHeartbeat();
      reconnectAttempts++;
      if (reconnectAttempts === 1) {
        autoDiscoverWifiSubnet();
      }
      scheduleReconnect();
    }
  }

  // Auto-Start Check: If initial host does not respond within 1.2s, auto-scan Wi-Fi sub-IPs!
  initialCheckTimer = setTimeout(() => {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      console.log('[AutoConnect] Host not connected within 1.2s. Auto-scanning Wi-Fi sub-IPs...');
      autoDiscoverWifiSubnet();
    }
  }, 1200);

  function send(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function sendRaw(buffer) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(buffer);
    }
  }

  function getBufferedAmount() {
    return (ws && ws.readyState === WebSocket.OPEN) ? ws.bufferedAmount : 0;
  }

  window.AppConnection = {
    connect,
    send,
    sendRaw,
    getBufferedAmount,
    onMessage: (fn) => jsonListeners.add(fn),
    onBinary: (fn) => binaryListeners.add(fn),
    updateStatus,
    autoDiscoverWifiSubnet,
    autoDiscoverPc: autoDiscoverWifiSubnet, // backwards compatibility
    getActiveHost: () => activeHost
  };
})(window);
