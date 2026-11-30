'use client';
import { useState, useRef, useEffect, useCallback } from 'react';

export function usePcAudioRelay({ send, registerListener, onHaptic, connected }) {
  const [isStreaming, setIsStreaming] = useState(false);
  const [volume, setVolumeState] = useState(100); // 0% - 500%
  const [latency, setLatency] = useState(25);

  const audioCtxRef = useRef(null);
  const gainNodeRef = useRef(null);
  const compressorRef = useRef(null);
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

    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setValueAtTime(clamped / 100, audioCtxRef.current.currentTime);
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
        gainNode.gain.setValueAtTime(volumeRef.current / 100, audioCtxRef.current.currentTime);
        gainNodeRef.current = gainNode;

        // Dynamics compressor to prevent distortion or clipping on high boost
        const compressor = audioCtxRef.current.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-3, audioCtxRef.current.currentTime);
        compressor.knee.setValueAtTime(6, audioCtxRef.current.currentTime);
        compressor.ratio.setValueAtTime(16, audioCtxRef.current.currentTime);
        compressor.attack.setValueAtTime(0.003, audioCtxRef.current.currentTime);
        compressor.release.setValueAtTime(0.08, audioCtxRef.current.currentTime);
        compressorRef.current = compressor;

        gainNode.connect(compressor);
        compressor.connect(audioCtxRef.current.destination);
      }

      // Mobile sleep prevention: start an inaudible continuous keep-alive oscillator
      // This tells mobile iOS/Android that audio is continuously active, preventing the OS
      // from putting the browser audio thread or tab to sleep during silence on the PC!
      if (!keepAliveOscRef.current) {
        try {
          const osc = audioCtxRef.current.createOscillator();
          const oscGain = audioCtxRef.current.createGain();
          // Amplitude so low it is completely silent (0.000001), but active in the audio graph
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

    const floatData = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      floatData[i] = int16[i] / 32768.0;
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
