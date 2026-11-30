'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Headphones,
  Volume2,
  VolumeX,
  CornerDownLeft,
  Zap
} from 'lucide-react';
import { Modal } from './ui/Modal';
import { Badge } from './ui/Badge';
import { ProgressBar } from './ui/ProgressBar';
import { Button } from './ui/Button';
import { Slider } from './ui/Slider';
import { TabGroup } from './ui/TabGroup';
import { Text } from './ui/Text';

export function AudioHubOverlay({
  visible,
  onClose,
  initialTab = 'send', // 'send' (Phone -> PC) | 'relay' (PC -> Phone)
  send,
  sendRaw,
  onHaptic,
  isSendingAudio,
  setIsSendingAudio,
  // Persistent PC Audio to Mobile (AudioRelay) props
  isRelayStreaming,
  relayVolume = 100,
  relayLatency = 25,
  setRelayVolume,
  toggleAudioRelay,
  startAudioRelay,
  stopAudioRelay
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  // Sync initial tab when opening
  useEffect(() => {
    if (visible && initialTab) {
      setActiveTab(initialTab);
    }
  }, [visible, initialTab]);

  // ==========================================
  // 1. SEND AUDIO (Phone Mic -> PC) STATES & LOGIC
  // ==========================================
  const [vuLevel, setVuLevel] = useState(0);
  const [micGain, setMicGain] = useState(1.4); // 1.0x to 2.2x preamp boost

  const micAudioCtxRef = useRef(null);
  const micMediaStreamRef = useRef(null);
  const micSourceRef = useRef(null);
  const micProcessorRef = useRef(null);
  const micGainRef = useRef(1.4);

  useEffect(() => {
    micGainRef.current = micGain;
  }, [micGain]);

  const downsampleTo16k = useCallback((channelData, sourceSampleRate) => {
    const boost = micGainRef.current;
    if (sourceSampleRate === 16000) {
      const pcm16 = new Int16Array(channelData.length);
      for (let i = 0; i < channelData.length; i++) {
        const s = Math.max(-1, Math.min(1, channelData[i] * boost));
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
      let accum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer && i < channelData.length; i++) {
        accum += channelData[i];
        count++;
      }
      const sample = count > 0 ? (accum / count) * boost : 0;
      const s = Math.max(-1, Math.min(1, sample));
      result[offsetResult] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      offsetResult++;
      offsetBuffer = nextOffsetBuffer;
    }
    return result;
  }, []);

  const stopSendAudio = useCallback(() => {
    if (micProcessorRef.current) {
      try { micProcessorRef.current.disconnect(); } catch (_) {}
      micProcessorRef.current = null;
    }
    if (micSourceRef.current) {
      try { micSourceRef.current.disconnect(); } catch (_) {}
      micSourceRef.current = null;
    }
    if (micAudioCtxRef.current) {
      try { micAudioCtxRef.current.close(); } catch (_) {}
      micAudioCtxRef.current = null;
    }
    if (micMediaStreamRef.current) {
      try {
        micMediaStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch (_) {}
      micMediaStreamRef.current = null;
    }
    setIsSendingAudio(false);
    setVuLevel(0);
  }, [setIsSendingAudio]);

  const startSendAudio = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Microphone streaming requires an HTTPS connection on mobile devices. Please access via port 3443.');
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

      micMediaStreamRef.current = stream;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx({ sampleRate: 16000 });
      micAudioCtxRef.current = audioCtx;

      const source = audioCtx.createMediaStreamSource(stream);
      micSourceRef.current = source;
      const processor = audioCtx.createScriptProcessor(2048, 1, 1);
      micProcessorRef.current = processor;

      const actualSampleRate = audioCtx.sampleRate || 16000;

      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        try {
          const outputData = e.outputBuffer.getChannelData(0);
          outputData.fill(0); // Mute feedback to phone speaker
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

      setIsSendingAudio(true);
      if (onHaptic) onHaptic(30);
    } catch (err) {
      console.error('[Send Audio Error]', err);
      alert('Microphone error: ' + (err.message || 'Permission denied'));
      stopSendAudio();
    }
  }, [downsampleTo16k, sendRaw, onHaptic, stopSendAudio, setIsSendingAudio]);

  const toggleSendAudio = () => {
    if (isSendingAudio) {
      stopSendAudio();
      if (onHaptic) onHaptic(20);
    } else {
      startSendAudio();
    }
  };

  const audioTabs = [
    { id: 'send', label: 'Send Audio', icon: Mic },
    { id: 'relay', label: 'AudioRelay', icon: Headphones }
  ];

  return (
    <Modal visible={visible} onClose={onClose} title="AUDIO HUB">
      {/* Top Segmented Mode Switcher */}
      <div style={{ marginBottom: '14px' }}>
        <TabGroup
          tabs={audioTabs}
          activeTab={activeTab}
          onChange={(tab) => {
            setActiveTab(tab);
            if (onHaptic) onHaptic(12);
          }}
          size="sm"
        />
      </div>

      {/* ========================================================
          TAB 1: SEND AUDIO (Phone Mic -> PC)
          ======================================================== */}
      {activeTab === 'send' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Status Badge */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Badge variant={isSendingAudio ? 'success' : 'neutral'} dot={true} pulse={isSendingAudio}>
              {isSendingAudio ? 'BROADCASTING PHONE MIC TO PC' : 'READY TO SEND AUDIO'}
            </Badge>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>16kHz Raw PCM</span>
          </div>

          {/* VU Audio Level Meter */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <Text variant="caption" color="muted">Input Level (VU Meter)</Text>
              <Text variant="caption" color={vuLevel > 60 ? 'cyan' : 'secondary'}>{vuLevel}%</Text>
            </div>
            <ProgressBar value={vuLevel} height="10px" variant="vu" borderRadius="6px" />
          </div>

          {/* Preamp Mic Boost Selector */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(0, 0, 0, 0.3)',
            padding: '8px 12px',
            borderRadius: '12px',
            border: '1px solid var(--border-glass)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Zap size={15} color="var(--accent-cyan)" />
              <Text variant="caption" color="primary">Mic Boost Gain:</Text>
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              {[
                { val: 1.0, label: '1.0x Norm' },
                { val: 1.5, label: '1.5x Studio' },
                { val: 2.2, label: '2.2x High' }
              ].map((item) => (
                <button
                  key={item.val}
                  onClick={() => {
                    setMicGain(item.val);
                    if (onHaptic) onHaptic(15);
                  }}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontWeight: micGain === item.val ? 700 : 500,
                    border: micGain === item.val ? '1px solid var(--accent-cyan)' : '1px solid rgba(255, 255, 255, 0.1)',
                    background: micGain === item.val ? 'rgba(0, 229, 255, 0.2)' : 'transparent',
                    color: micGain === item.val ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Big Circular Start/Stop Button */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', margin: '6px 0' }}>
            <Button
              onClick={toggleSendAudio}
              onHaptic={onHaptic}
              hapticPattern={30}
              variant={isSendingAudio ? 'danger' : 'primary'}
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '50%',
                boxShadow: isSendingAudio ? '0 0 24px rgba(255, 61, 113, 0.5)' : 'none'
              }}
            >
              {isSendingAudio ? <MicOff size={30} /> : <Mic size={30} />}
            </Button>
            <span style={{ fontSize: '12px', fontWeight: 600, color: isSendingAudio ? 'var(--accent-green)' : 'var(--text-primary)' }}>
              {isSendingAudio ? 'Live: PC & Apps hearing phone audio' : 'Tap to Start Sending Audio to PC'}
            </span>
            <Text variant="caption" color="muted" style={{ textAlign: 'center', maxWidth: '320px', lineHeight: '1.4' }}>
              Streams directly to PC Virtual Mic (CABLE Input). Works seamlessly with Google Meet, Discord, Zoom & Antigravity voice.
            </Text>
          </div>

          {/* Action Footer: Send Enter */}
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
        </div>
      )}

      {/* ========================================================
          TAB 2: AUDIORELAY (PC Sound -> Phone Headphones)
          Uses persistent top-level usePcAudioRelay state!
          ======================================================== */}
      {activeTab === 'relay' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Status Badge & Latency */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Badge variant={isRelayStreaming ? 'info' : 'neutral'} dot={true} pulse={isRelayStreaming}>
              {isRelayStreaming ? 'STREAMING PC AUDIO TO PHONE' : 'AUDIORELAY STREAM PAUSED'}
            </Badge>
            <span style={{ fontSize: '11px', color: 'var(--accent-cyan)', fontWeight: 600 }}>
              {isRelayStreaming ? `~${relayLatency}ms • 48kHz` : '48kHz Stereo'}
            </span>
          </div>

          {/* Volume Control with Preamp Boost */}
          <div style={{
            background: 'rgba(0, 0, 0, 0.3)',
            padding: '12px 14px',
            borderRadius: '14px',
            border: '1px solid var(--border-glass)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Volume2 size={16} color="var(--accent-cyan)" />
                <Text variant="caption" color="primary">Headphone Volume & Boost</Text>
              </div>
              <Badge variant={relayVolume > 100 ? 'warning' : 'neutral'} size="sm">
                {relayVolume}% {relayVolume > 200 ? '🔥' : (relayVolume > 100 ? '⚡' : '')}
              </Badge>
            </div>

            <Slider
              value={relayVolume}
              onChange={setRelayVolume}
              min={0}
              max={500}
              step={5}
              unit="%"
            />

            {/* Quick Volume Preset Pills */}
            <div style={{ display: 'flex', gap: '6px', marginTop: '10px', justifyContent: 'flex-end' }}>
              {[
                { val: 100, label: '100% Norm' },
                { val: 200, label: '200% Boost ⚡' },
                { val: 500, label: '500% Max 🔥' }
              ].map((preset) => (
                <button
                  key={preset.val}
                  onClick={() => {
                    if (setRelayVolume) setRelayVolume(preset.val);
                    if (onHaptic) onHaptic(15);
                  }}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontWeight: relayVolume === preset.val ? 700 : 500,
                    border: relayVolume === preset.val ? '1px solid var(--accent-cyan)' : '1px solid rgba(255, 255, 255, 0.1)',
                    background: relayVolume === preset.val ? 'rgba(0, 229, 255, 0.2)' : 'transparent',
                    color: relayVolume === preset.val ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Big Circular Start/Stop Headphones Button */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', margin: '6px 0' }}>
            <Button
              onClick={() => {
                if (toggleAudioRelay) toggleAudioRelay();
                if (onHaptic) onHaptic(30);
              }}
              variant={isRelayStreaming ? 'accent' : 'default'}
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '50%',
                boxShadow: isRelayStreaming ? '0 0 24px rgba(0, 229, 255, 0.5)' : 'none'
              }}
            >
              <Headphones size={30} color={isRelayStreaming ? '#000' : 'var(--accent-cyan)'} />
            </Button>
            <span style={{ fontSize: '12px', fontWeight: 600, color: isRelayStreaming ? 'var(--accent-cyan)' : 'var(--text-primary)' }}>
              {isRelayStreaming ? 'Listening: Playing PC sound through phone' : 'Tap to Listen to PC Audio (AudioRelay)'}
            </span>
            <Text variant="caption" color="muted" style={{ textAlign: 'center', maxWidth: '320px', lineHeight: '1.4' }}>
              Turn your phone into wireless headphones. Hear YouTube, Spotify, movies and PC game audio directly on your phone with zero lag. Audio continues playing in background while using mouse pad.
            </Text>
          </div>
        </div>
      )}
    </Modal>
  );
}
