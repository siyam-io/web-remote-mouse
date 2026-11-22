'use client';
import { useState, useEffect, useRef } from 'react';
import { Camera, Maximize, RefreshCw, Download, Radio, Shield, Video } from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Text } from '../components/ui/Text';

export function CameraMonitor() {
  const [connected, setConnected] = useState(false);
  const [hasFeed, setHasFeed] = useState(false);
  const [fps, setFps] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const imgRef = useRef(null);
  const wsRef = useRef(null);
  const frameCountRef = useRef(0);
  const lastFpsTimeRef = useRef(Date.now());
  const currentBlobUrlRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/ws`;

    const ws = new WebSocket(wsUrl);
    ws.binaryType = 'arraybuffer';
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      // Register as a camera viewer
      ws.send(JSON.stringify({ type: 'register_camera_viewer' }));
    };

    ws.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        setHasFeed(true);
        frameCountRef.current++;

        const blob = new Blob([event.data], { type: 'image/jpeg' });
        if (currentBlobUrlRef.current) {
          URL.revokeObjectURL(currentBlobUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        currentBlobUrlRef.current = url;

        if (imgRef.current) {
          imgRef.current.src = url;
        }

        const now = Date.now();
        if (now - lastFpsTimeRef.current >= 1000) {
          setFps(frameCountRef.current);
          frameCountRef.current = 0;
          lastFpsTimeRef.current = now;
        }
      }
    };

    ws.onclose = () => {
      setConnected(false);
      setHasFeed(false);
    };

    return () => {
      if (currentBlobUrlRef.current) {
        URL.revokeObjectURL(currentBlobUrlRef.current);
      }
      try { ws.close(); } catch (_) {}
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const captureSnapshot = () => {
    if (!imgRef.current || !currentBlobUrlRef.current) return;
    const a = document.createElement('a');
    a.href = currentBlobUrlRef.current;
    a.download = `mobile_cam_snapshot_${Date.now()}.jpg`;
    a.click();
  };

  return (
    <div style={{
      width: '100vw',
      minHeight: '100vh',
      backgroundColor: '#070a12',
      color: '#fff',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '20px'
    }}>
      {/* Top Header */}
      <div style={{
        width: '100%',
        maxWidth: '1200px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 20px',
        background: 'var(--bg-glass)',
        backdropFilter: 'blur(16px)',
        border: '1px solid var(--border-glass)',
        borderRadius: '16px',
        marginBottom: '16px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Camera size={24} color="var(--accent-cyan)" />
          <div>
            <h1 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
              Mobile HD Webcam Monitor
            </h1>
            <Text variant="caption" color="muted">
              Live Phone Camera Stream for Google Meet, Zoom & Discord
            </Text>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Badge variant={hasFeed ? 'success' : (connected ? 'warning' : 'danger')} dot={true} pulse={hasFeed}>
            {hasFeed ? `LIVE • ${fps} FPS` : (connected ? 'AWAITING PHONE' : 'DISCONNECTED')}
          </Badge>

          <Button onClick={() => setIsFlipped(!isFlipped)} size="sm">
            <RefreshCw size={14} />
            <span>Mirror</span>
          </Button>

          <Button onClick={captureSnapshot} size="sm" disabled={!hasFeed}>
            <Download size={14} />
            <span>Snapshot</span>
          </Button>

          <Button onClick={toggleFullscreen} variant="primary" size="sm">
            <Maximize size={14} />
            <span>Fullscreen</span>
          </Button>
        </div>
      </div>

      {/* Main Video Viewport */}
      <div style={{
        width: '100%',
        maxWidth: '1200px',
        flex: 1,
        minHeight: '540px',
        background: '#000',
        borderRadius: '20px',
        overflow: 'hidden',
        border: '1px solid var(--border-glass)',
        boxShadow: '0 12px 48px rgba(0, 0, 0, 0.8)',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        {/* The Live Video Image */}
        <img
          ref={imgRef}
          alt="Phone Camera Feed"
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            objectFit: 'contain',
            transform: isFlipped ? 'scaleX(-1)' : 'none',
            display: hasFeed ? 'block' : 'none'
          }}
        />

        {/* Standby Placeholder */}
        {!hasFeed && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '14px',
            padding: '30px',
            textAlign: 'center'
          }}>
            <div style={{
              width: '80px',
              height: '80px',
              borderRadius: '50%',
              background: 'rgba(0, 229, 255, 0.1)',
              border: '2px dashed var(--accent-cyan)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Video size={36} color="var(--accent-cyan)" />
            </div>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '6px' }}>
                Waiting for Mobile Camera Stream...
              </h2>
              <Text variant="body" color="muted">
                Open Web Remote Mouse on your phone and tap the <b>Camera</b> button to begin streaming.
              </Text>
            </div>
          </div>
        )}
      </div>

      {/* Meeting Setup Card */}
      <div style={{
        width: '100%',
        maxWidth: '1200px',
        background: 'var(--bg-glass)',
        backdropFilter: 'blur(16px)',
        border: '1px solid var(--border-glass)',
        borderRadius: '16px',
        padding: '16px 20px',
        marginTop: '16px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: '16px'
      }}>
        <div>
          <Text variant="title" color="cyan" style={{ display: 'block', marginBottom: '4px' }}>
            Method 1: Direct Meeting Window Share (Instant)
          </Text>
          <Text variant="caption" color="secondary" style={{ lineHeight: '1.5' }}>
            In Google Meet, Zoom, or Discord, click <b>Share Screen → Window</b>, and select this <b>Mobile HD Webcam Monitor</b> window. Your phone camera will be shared directly into the call in HD!
          </Text>
        </div>

        <div>
          <Text variant="title" color="green" style={{ display: 'block', marginBottom: '4px' }}>
            Method 2: OBS Virtual Camera (True Windows Webcam)
          </Text>
          <Text variant="caption" color="secondary" style={{ lineHeight: '1.5' }}>
            In OBS Studio, add a Browser Source pointing to <code>http://localhost:3000/video_feed</code>, then click <b>Start Virtual Camera</b>. All meeting apps will detect it as a physical Windows webcam!
          </Text>
        </div>
      </div>
    </div>
  );
}

export default function CameraPage() {
  return <CameraMonitor />;
}
