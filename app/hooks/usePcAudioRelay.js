'use client';
import { useState, useRef, useEffect, useCallback } from 'react';

export function usePcAudioRelay({ send, registerListener, onHaptic, connected }) {
  const [isStreaming, setIsStreaming] = useState(false);
  const [volume, setVolumeState] = useState(100); // 0% - 500%
  const [latency, setLatency] = useState(25);

  const audioCtxRef = useRef(null);
  const gainNodeRef = useRef(null);
  const keepAliveOscRef = useRef(null);
  const keepAliveGainRef = useRef(null);
  const nextPlayTimeRef = useRef(0);
  const packetsCountRef = useRef(0);
  const lastStatsTimeRef = useRef(Date.now());
  const isStreamingRef = useRef(false);
  const volumeRef = useRef(100);
  const heartbeatTimerRef = useRef(null);

  useEffect(() => {
    isStreamingRef.current = isStreaming;
  }, [isStreaming]);

  // Adjust volume / preamp boost dynamically
  const setVolume = useCallback((val) => {
    const clamped = Math.max(0, Math.min(600, Math.round(val)));
    setVolumeState(clamped);
    volumeRef.current = clamped;

    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = clamped === 0 ? 0 : 1;
      if (audioCtxRef.current) {
        try {
          gainNodeRef.current.gain.setValueAtTime(clamped === 0 ? 0 : 1, audioCtxRef.current.currentTime);
        } catch (_) {}
      }
    }
  }, []);

  const stopStream = useCallback(() => {
    if (!isStreamingRef.current) return;
    isStreamingRef.current = false;
    setIsStreaming(false);

    clearInterval(heartbeatTimerRef.current);

    try {
      send({ type: 'stop_pc_audio_stream' });
    } catch (_) {}

    // Clean up keep-alive oscillator
    if (keepAliveOscRef.current) {
      try {
        keepAliveOscRef.current.stop();
        keepAliveOscRef.current.disconnect();
      } catch (_) {}
      keepAliveOscRef.current = null;
    }
    if (keepAliveGainRef.current) {
      try { keepAliveGainRef.current.disconnect(); } catch (_) {}
      keepAliveGainRef.current = null;
    }

    if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
      try { audioCtxRef.current.suspend(); } catch (_) {}
    }

    if (onHaptic) onHaptic(20);
  }, [send, onHaptic]);

  const startStream = useCallback(async () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx({ sampleRate: 48000 });
      }

      if (audioCtxRef.current.state === 'suspended') {
        await audioCtxRef.current.resume();
      }

      if (!gainNodeRef.current) {
        const gainNode = audioCtxRef.current.createGain();
        gainNode.gain.value = volumeRef.current === 0 ? 0 : 1;
        gainNodeRef.current = gainNode;

        // Connect directly to destination without any restrictive compressor
        // that suppresses or squashes preamp volume boost!
        gainNode.connect(audioCtxRef.current.destination);
      }

      // Mobile sleep prevention: start an inaudible continuous keep-alive oscillator
      if (!keepAliveOscRef.current) {
        try {
          const osc = audioCtxRef.current.createOscillator();
          const oscGain = audioCtxRef.current.createGain();
          oscGain.gain.setValueAtTime(0.000001, audioCtxRef.current.currentTime);
          osc.connect(oscGain);
          oscGain.connect(audioCtxRef.current.destination);
          osc.start();
          keepAliveOscRef.current = osc;
          keepAliveGainRef.current = oscGain;
        } catch (_) {}
      }

      nextPlayTimeRef.current = audioCtxRef.current.currentTime + 0.03;
      packetsCountRef.current = 0;
      lastStatsTimeRef.current = Date.now();

      // Send request to server to begin forwarding PC loopback audio
      send({ type: 'start_pc_audio_stream' });

      // Start periodic keep-alive heartbeat every 5s so server connection never forgets
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = setInterval(() => {
        if (isStreamingRef.current) {
          try {
            send({ type: 'pc_audio_heartbeat' });
          } catch (_) {}
        }
      }, 5000);

      isStreamingRef.current = true;
      setIsStreaming(true);
      if (onHaptic) onHaptic(30);
    } catch (err) {
      console.error('[PC Audio to Mobile Error]', err);
      alert('Could not start PC Audio Stream: ' + (err.message || err));
      stopStream();
    }
  }, [send, onHaptic, stopStream]);

  const toggleStream = useCallback(() => {
    if (isStreamingRef.current) {
      stopStream();
    } else {
      startStream();
    }
  }, [startStream, stopStream]);

  // Auto re-arm stream whenever connection reconnects if user was streaming
  useEffect(() => {
    if (connected && isStreamingRef.current) {
      console.log('[AudioRelay] WebSocket connected, re-arming PC audio stream...');
      try {
        send({ type: 'start_pc_audio_stream' });
      } catch (_) {}
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    }
  }, [connected, send]);

  // Handle incoming PCM buffer from server
  const handlePcmChunk = useCallback((arrayBuffer) => {
    if (!isStreamingRef.current || !audioCtxRef.current || !gainNodeRef.current) {
      return;
    }

    // Auto resume if suspended without blocking the current chunk
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }

    // Skip JPEG frames from camera (start with 0xFF, 0xD8)
    if (arrayBuffer.byteLength > 2) {
      const u8 = new Uint8Array(arrayBuffer, 0, 2);
      if (u8[0] === 0xFF && u8[1] === 0xD8) {
        return;
      }
    }

    // Guard against odd byteLength
    const byteLen = arrayBuffer.byteLength - (arrayBuffer.byteLength % 2);
    if (byteLen <= 0) return;

    const int16 = new Int16Array(arrayBuffer, 0, byteLen / 2);
    if (int16.length === 0) return;

    const currentVol = volumeRef.current;
    const mult = currentVol / 100;
    const floatData = new Float32Array(int16.length);

    if (mult === 0) {
      floatData.fill(0);
    } else if (mult <= 1.0) {
      // Linear clean volume attenuation below 100%
      for (let i = 0; i < int16.length; i++) {
        floatData[i] = (int16[i] / 32768.0) * mult;
      }
    } else {
      // PREAMP VOLUME BOOSTER (100% - 600%):
      // Uses Hyperbolic Tangent (tanh) analog tape soft-saturation curve:
      // 1. Amplifies quiet dialogue and audio by full multiplier (up to 5x-6x louder!)
      // 2. Smoothly curves loud peaks as they approach 1.0 without harsh digital clipping or crackle
      // 3. Audio stays crystal clear while being MASSIVELY louder on phone speakers!
      for (let i = 0; i < int16.length; i++) {
        const x = (int16[i] / 32768.0) * mult;
        floatData[i] = Math.tanh(x);
      }
    }

    const audioBuffer = audioCtxRef.current.createBuffer(1, floatData.length, 48000);
    audioBuffer.copyToChannel(floatData, 0);

    const source = audioCtxRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(gainNodeRef.current);

    const now = audioCtxRef.current.currentTime;
    if (nextPlayTimeRef.current < now || nextPlayTimeRef.current - now > 0.12) {
      nextPlayTimeRef.current = now + 0.02;
    }

    source.start(nextPlayTimeRef.current);
    nextPlayTimeRef.current += audioBuffer.duration;

    packetsCountRef.current++;
    const curTime = Date.now();
    if (curTime - lastStatsTimeRef.current >= 1000) {
      const latencyMs = Math.max(15, Math.round((nextPlayTimeRef.current - now) * 1000));
      setLatency(latencyMs);
      packetsCountRef.current = 0;
      lastStatsTimeRef.current = curTime;
    }
  }, []);

  // Register binary WebSocket listener
  useEffect(() => {
    if (!registerListener) return;
    const unsubscribe = registerListener('__binary__', handlePcmChunk);
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [registerListener, handlePcmChunk]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearInterval(heartbeatTimerRef.current);
      if (isStreamingRef.current) {
        try {
          send({ type: 'stop_pc_audio_stream' });
        } catch (_) {}
      }
      if (keepAliveOscRef.current) {
        try { keepAliveOscRef.current.stop(); } catch (_) {}
      }
      if (audioCtxRef.current) {
        try { audioCtxRef.current.close(); } catch (_) {}
      }
    };
  }, [send]);

  return {
    isStreaming,
    volume,
    latency,
    setVolume,
    startStream,
    stopStream,
    toggleStream
  };
}
