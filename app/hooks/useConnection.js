'use client';
import { useState, useEffect, useRef, useCallback } from 'react';

export function useConnection() {
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [pcName, setPcName] = useState('My PC');
  const [latency, setLatency] = useState(0);
  const [activeHost, setActiveHost] = useState('');

  const wsRef = useRef(null);
  const listenersRef = useRef(new Map());
  const reconnectTimerRef = useRef(null);
  const pingTimerRef = useRef(null);
  const lastPingTimeRef = useRef(0);

  const registerListener = useCallback((type, handler) => {
    if (!listenersRef.current.has(type)) {
      listenersRef.current.set(type, new Set());
    }
    listenersRef.current.get(type).add(handler);
    return () => {
      listenersRef.current.get(type)?.delete(handler);
    };
  }, []);

  const send = useCallback((payload) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const sendRaw = useCallback((buffer) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(buffer);
    }
  }, []);

  const connectToHost = useCallback((host) => {
    if (typeof window === 'undefined') return;
    if (wsRef.current) {
      try { wsRef.current.close(); } catch (_) {}
      wsRef.current = null;
    }

    setConnecting(true);
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const port = window.location.port || (protocol === 'wss:' ? '3443' : '3000');
    const wsUrl = `${protocol}//${host}:${port}/ws`;

    try {
      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';

      ws.onopen = () => {
        setConnected(true);
        setConnecting(false);
        setActiveHost(host);

        // Start ping loop for latency tracking
        clearInterval(pingTimerRef.current);
        pingTimerRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            lastPingTimeRef.current = performance.now();
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 3000);
      };

      ws.onmessage = (event) => {
        if (typeof event.data === 'string') {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'pong') {
              const rtt = Math.round(performance.now() - lastPingTimeRef.current);
              setLatency(rtt);
            }
            if (data.type === 'device_info' && data.pcName) {
              setPcName(data.pcName);
            }
            const handlers = listenersRef.current.get(data.type);
            if (handlers) {
              handlers.forEach((fn) => fn(data));
            }
          } catch (_) {}
        } else if (event.data instanceof ArrayBuffer) {
          const binaryHandlers = listenersRef.current.get('__binary__');
          if (binaryHandlers) {
            binaryHandlers.forEach((fn) => fn(event.data));
          }
        }
      };

      ws.onclose = () => {
        setConnected(false);
        setConnecting(false);
        clearInterval(pingTimerRef.current);

        // Auto reconnect after 1.5s
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = setTimeout(() => {
          connectToHost(host);
        }, 1500);
      };

      ws.onerror = () => {
        try { ws.close(); } catch (_) {}
      };

      wsRef.current = ws;
    } catch (_) {
      setConnecting(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const initialHost = window.location.hostname || 'localhost';
    setActiveHost(initialHost);
    connectToHost(initialHost);

    return () => {
      clearInterval(pingTimerRef.current);
      clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        try { wsRef.current.close(); } catch (_) {}
      }
    };
  }, [connectToHost]);

  return {
    connected,
    connecting,
    pcName,
    latency,
    activeHost,
    send,
    sendRaw,
    registerListener,
    reconnect: () => connectToHost(activeHost)
  };
}
