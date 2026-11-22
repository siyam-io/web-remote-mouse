'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Camera, SwitchCamera, Zap, ZapOff, Maximize, ExternalLink, Video, VideoOff } from 'lucide-react';
import { Modal } from './ui/Modal';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { TabGroup } from './ui/TabGroup';
import { Text } from './ui/Text';
import { useHaptics } from '../context/HapticContext';

export function CamOverlay({ visible, onClose, sendRaw, send }) {
  const [isStreaming, setIsStreaming] = useState(false);
  const [facingMode, setFacingMode] = useState('environment'); // 'environment' (back) | 'user' (front)
  const [resMode, setResMode] = useState('720p'); // '1080p' | '720p' | '480p'
  const [fps, setFps] = useState(0);
  const [hasTorch, setHasTorch] = useState(false);
  const [isTorchOn, setIsTorchOn] = useState(false);

  const { triggerHaptic } = useHaptics();

  const videoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const intervalRef = useRef(null);
  const canvasRef = useRef(null);

  const fpsCountRef = useRef(0);
  const lastFpsTimeRef = useRef(Date.now());

  const resTabs = [
    { id: '480p', label: '480p SD' },
    { id: '720p', label: '720p HD' },
    { id: '1080p', label: '1080p FHD' }
  ];

  const getTargetDimensions = useCallback(() => {
    if (resMode === '1080p') return { w: 1920, h: 1080, q: 0.65 };
    if (resMode === '480p') return { w: 640, h: 480, q: 0.50 };
    return { w: 1280, h: 720, q: 0.60 }; // 720p default
  }, [resMode]);

  const stopCamera = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch (_) {}
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
    setFps(0);
    setIsTorchOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Camera requires HTTPS on mobile. Please access via HTTPS port 3443.');
        return;
      }

      // Stop any existing stream
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }

      const dims = getTargetDimensions();
      const constraints = {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: dims.w },
          height: { ideal: dims.h },
          frameRate: { ideal: 30, max: 30 }
        },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      mediaStreamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }

      // Check if torch/flashlight is supported
      const track = stream.getVideoTracks()[0];
      const capabilities = track.getCapabilities ? track.getCapabilities() : {};
      setHasTorch(Boolean(capabilities.torch));

      // Setup offscreen canvas
      if (!canvasRef.current) {
        canvasRef.current = document.createElement('canvas');
      }
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d', { willReadFrequently: false });

      canvas.width = dims.w;
      canvas.height = dims.h;

      // Start frame capture loop (targeting ~25-30 FPS)
      fpsCountRef.current = 0;
      lastFpsTimeRef.current = Date.now();

      clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;

        ctx.drawImage(videoRef.current, 0, 0, dims.w, dims.h);

        canvas.toBlob((blob) => {
          if (!blob) return;
          blob.arrayBuffer().then((buf) => {
            sendRaw(buf);
            fpsCountRef.current++;

            const now = Date.now();
            if (now - lastFpsTimeRef.current >= 1000) {
              setFps(fpsCountRef.current);
              fpsCountRef.current = 0;
              lastFpsTimeRef.current = now;
            }
          });
        }, 'image/jpeg', dims.q);
      }, 40); // 25 FPS interval

      setIsStreaming(true);
      triggerHaptic(25);
    } catch (err) {
      console.error('[Cam Error]', err);
      alert('Could not start camera: ' + (err.message || 'Permission denied'));
      stopCamera();
    }
  }, [facingMode, getTargetDimensions, sendRaw, triggerHaptic, stopCamera]);

  // Flip front/back camera
  const toggleFlip = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    triggerHaptic(20);
  };

  // Toggle flashlight
  const toggleTorch = async () => {
    if (!mediaStreamRef.current || !hasTorch) return;
    try {
      const track = mediaStreamRef.current.getVideoTracks()[0];
      const nextTorch = !isTorchOn;
      await track.applyConstraints({ advanced: [{ torch: nextTorch }] });
      setIsTorchOn(nextTorch);
      triggerHaptic(15);
    } catch (_) {}
  };

  // Re-start camera when facingMode or resolution changes while streaming
  useEffect(() => {
    if (isStreaming) {
      startCamera();
    }
  }, [facingMode, resMode]);

  // Cleanup on close
  useEffect(() => {
    if (!visible && isStreaming) {
      stopCamera();
    }
  }, [visible, isStreaming, stopCamera]);

  return (
    <Modal visible={visible} onClose={onClose} title="📹 PC WEBCAM / MEETING CAMERA">
      {/* Top Status & Controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
        <Badge variant={isStreaming ? 'success' : 'neutral'} dot={true} pulse={isStreaming}>
          {isStreaming ? `● LIVE • ${fps} FPS` : 'STANDBY'}
        </Badge>

        <div style={{ display: 'flex', gap: '6px' }}>
          {hasTorch && (
            <Button
              onClick={toggleTorch}
              onHaptic={triggerHaptic}
              variant={isTorchOn ? 'primary' : 'default'}
              size="sm"
              title="Toggle Flashlight"
            >
              {isTorchOn ? <Zap size={14} /> : <ZapOff size={14} />}
            </Button>
          )}

          <Button
            onClick={toggleFlip}
            onHaptic={triggerHaptic}
            size="sm"
            title="Flip Front / Back Camera"
          >
            <SwitchCamera size={14} />
            <span>Flip</span>
          </Button>
        </div>
      </div>

      {/* Video Preview Box */}
      <div style={{
        width: '100%',
        aspectRatio: '16/9',
        backgroundColor: '#000',
        borderRadius: '12px',
        overflow: 'hidden',
        border: '1px solid var(--border-glass)',
        position: 'relative',
        marginBottom: '12px'
      }}>
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: facingMode === 'user' ? 'scaleX(-1)' : 'none'
          }}
        />

        {!isStreaming && (
          <div style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            background: 'rgba(0, 0, 0, 0.75)'
          }}>
            <Camera size={36} color="var(--text-muted)" />
            <Text variant="caption" color="secondary">Camera is currently stopped</Text>
          </div>
        )}
      </div>

      {/* Resolution Selector using atomic TabGroup */}
      <div style={{ marginBottom: '14px' }}>
        <Text variant="caption" color="secondary" style={{ display: 'block', marginBottom: '6px' }}>
          Stream Quality (Zoom & Google Meet)
        </Text>
        <TabGroup
          tabs={resTabs}
          activeTab={resMode}
          onChange={setResMode}
          onHaptic={triggerHaptic}
          size="sm"
        />
      </div>

      {/* Main Start / Stop Button */}
      <Button
        onClick={isStreaming ? stopCamera : startCamera}
        onHaptic={triggerHaptic}
        hapticPattern={30}
        variant={isStreaming ? 'danger' : 'primary'}
        fullWidth={true}
        size="lg"
        style={{ marginBottom: '12px' }}
      >
        {isStreaming ? (
          <>
            <VideoOff size={18} />
            <span>Stop Camera Stream</span>
          </>
        ) : (
          <>
            <Video size={18} />
            <span>Start Streaming to PC</span>
          </>
        )}
      </Button>

      {/* Google Meet & Zoom Guide */}
      <div style={{
        background: 'rgba(0, 0, 0, 0.45)',
        borderRadius: '10px',
        padding: '10px',
        border: '1px solid var(--border-glass)',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Text variant="title" color="cyan" style={{ fontSize: '11px' }}>
            💼 Meeting Setup (Google Meet, Zoom, Discord):
          </Text>
        </div>
        <Text variant="caption" color="muted" style={{ lineHeight: '1.4' }}>
          ১. পিসিতে ব্রাউজারে <b style={{ color: 'var(--text-primary)' }}>http://localhost:3000/camera</b> ওপেন করুন।<br />
          ২. গুগল মিট বা জুমে <b>Share Screen → Window</b> দিয়ে ওই মনিটর উইন্ডো শেয়ার করুন।<br />
          ৩. অথবা OBS Studio-তে Browser Source (<code style={{ color: 'var(--accent-cyan)' }}>/video_feed</code>) অ্যাড করে <b>Start Virtual Camera</b> দিন।
        </Text>
      </div>
    </Modal>
  );
}
