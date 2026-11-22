'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, CornerDownLeft } from 'lucide-react';
import { Modal } from './ui/Modal';
import { Badge } from './ui/Badge';
import { ProgressBar } from './ui/ProgressBar';
import { Button } from './ui/Button';

export function MicOverlay({ visible, onClose, send, sendRaw, onHaptic }) {
  const [isRecording, setIsRecording] = useState(false);
  const [vuLevel, setVuLevel] = useState(0);

  const audioCtxRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const processorRef = useRef(null);

  const downsampleTo16k = useCallback((channelData, sourceSampleRate) => {
    const BOOST = 1.4;
    if (sourceSampleRate === 16000) {
      const pcm16 = new Int16Array(channelData.length);
      for (let i = 0; i < channelData.length; i++) {
        const s = Math.max(-1, Math.min(1, channelData[i] * BOOST));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }
      return pcm16;
    }
    const ratio = sourceSampleRate / 16000;
    const newLength = Math.round(channelData.length / ratio);
    const result = new Int16Array(newLength);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < result.length) {
      const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
      let accum = 0, count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer && i < channelData.length; i++) {
        accum += channelData[i];
        count++;
      }
      const sample = count > 0 ? (accum / count) * BOOST : 0;
      const s = Math.max(-1, Math.min(1, sample));
      result[offsetResult] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      offsetResult++;
      offsetBuffer = nextOffsetBuffer;
    }
    return result;
  }, []);

  const stopDirectMic = useCallback(() => {
    if (processorRef.current) {
      try { processorRef.current.disconnect(); } catch (_) {}
      processorRef.current = null;
    }
    if (audioCtxRef.current) {
      try { audioCtxRef.current.close(); } catch (_) {}
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch (_) {}
      mediaStreamRef.current = null;
    }
    setIsRecording(false);
    setVuLevel(0);
  }, []);

  const startDirectMic = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Microphone requires HTTPS connection on mobile. Please access via HTTPS port 3443.');
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      mediaStreamRef.current = stream;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx({ sampleRate: 16000 });
      audioCtxRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(2048, 1, 1);
      processorRef.current = processor;

      const actualSampleRate = audioCtx.sampleRate || 16000;

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);

        try {
          const outputData = e.outputBuffer.getChannelData(0);
          outputData.fill(0);
        } catch (_) {}

        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sum / inputData.length);
        const percent = Math.min(100, Math.round(rms * 450));
        setVuLevel(percent);

        const pcm16 = downsampleTo16k(inputData, actualSampleRate);
        sendRaw(pcm16.buffer);
      };

      source.connect(processor);
      processor.connect(audioCtx.destination);

      setIsRecording(true);
      onHaptic(30);
    } catch (err) {
      console.error('[Mic Error]', err);
      alert('Microphone error: ' + (err.message || 'Permission denied'));
      stopDirectMic();
    }
  }, [downsampleTo16k, sendRaw, onHaptic, stopDirectMic]);

  const toggleRecording = () => {
    if (isRecording) {
      stopDirectMic();
      onHaptic(20);
    } else {
      startDirectMic();
    }
  };

  useEffect(() => {
    if (!visible && isRecording) {
      stopDirectMic();
    }
  }, [visible, isRecording, stopDirectMic]);

  return (
    <Modal visible={visible} onClose={onClose} title="🎙️ DIRECT PC MIC">
      {/* Status Badge */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <Badge variant={isRecording ? 'success' : 'neutral'} dot={true} pulse={isRecording}>
          {isRecording ? 'STREAMING RAW VOICE TO PC' : 'READY TO STREAM'}
        </Badge>
      </div>

      {/* VU Audio Level Meter */}
      <div style={{ marginBottom: '14px' }}>
        <ProgressBar value={vuLevel} height="10px" variant="vu" borderRadius="6px" />
      </div>

      {/* Main Mic Button */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', margin: '8px 0 16px' }}>
        <Button
          onClick={toggleRecording}
          onHaptic={onHaptic}
          hapticPattern={30}
          variant={isRecording ? 'danger' : 'primary'}
          style={{ width: '64px', height: '64px', borderRadius: '50%' }}
        >
          {isRecording ? <MicOff size={28} /> : <Mic size={28} />}
        </Button>
        <span style={{ fontSize: '12px', fontWeight: 500, color: isRecording ? 'var(--accent-green)' : 'var(--text-secondary)' }}>
          {isRecording ? 'Speak now — Antigravity & PC hearing your voice' : 'Tap to start direct voice'}
        </span>
      </div>

      {/* Action Footer */}
      <Button
        onClick={() => send({ type: 'keyboard_key', key: 'Enter' })}
        onHaptic={onHaptic}
        fullWidth={true}
        variant="default"
        size="md"
      >
        <CornerDownLeft size={14} />
        <span>Send Enter to PC</span>
      </Button>
    </Modal>
  );
}
