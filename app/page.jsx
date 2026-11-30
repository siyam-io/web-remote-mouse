'use client';
import { useState } from 'react';
import { useConnection } from './hooks/useConnection';
import { useWakeLock } from './hooks/useWakeLock';
import { useHaptics } from './context/HapticContext';
import { usePcAudioRelay } from './hooks/usePcAudioRelay';
import { Header } from './components/Header';
import { AudioBanner } from './components/AudioBanner';
import { Trackpad } from './components/Trackpad';
import { AudioHubOverlay } from './components/AudioHubOverlay';
import { CamOverlay } from './components/CamOverlay';
import { VirtualKeyboard } from './components/VirtualKeyboard';
import { DrawerMenu } from './components/DrawerMenu';

export default function RemoteMousePage() {
  const {
    connected,
    connecting,
    pcName,
    latency,
    send,
    sendRaw,
    registerListener
  } = useConnection();

  const { triggerHaptic } = useHaptics();
  useWakeLock();

  // Persistent PC Audio to Mobile Streaming (AudioRelay)
  const {
    isStreaming: isRelayStreaming,
    volume: relayVolume,
    latency: relayLatency,
    setVolume: setRelayVolume,
    startStream: startAudioRelay,
    stopStream: stopAudioRelay,
    toggleStream: toggleAudioRelay
  } = usePcAudioRelay({
    send,
    registerListener,
    onHaptic: triggerHaptic,
    connected
  });

  // Audio Hub (Send Audio + AudioRelay) Overlay States
  const [isAudioHubOpen, setIsAudioHubOpen] = useState(false);
  const [audioInitialTab, setAudioInitialTab] = useState('send');
  const [isSendingAudio, setIsSendingAudio] = useState(false);

  // Other Overlays
  const [isCamOverlayOpen, setIsCamOverlayOpen] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [sensitivity, setSensitivity] = useState(1.2);
  const [scrollSensitivity, setScrollSensitivity] = useState(1.0);

  return (
    <main style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Responsive Top Header */}
      <Header
        connected={connected}
        connecting={connecting}
        pcName={pcName}
        latency={latency}
        isSendingAudio={isSendingAudio}
        onOpenSendAudio={() => {
          setAudioInitialTab('send');
          setIsAudioHubOpen(true);
        }}
        isRelayStreaming={isRelayStreaming}
        onToggleAudioRelay={toggleAudioRelay}
        onOpenAudioRelay={() => {
          setAudioInitialTab('relay');
          setIsAudioHubOpen(true);
        }}
        isCamActive={isCamOverlayOpen}
        onToggleCam={() => setIsCamOverlayOpen((prev) => !prev)}
        onToggleKeyboard={() => setIsKeyboardOpen((prev) => !prev)}
        onToggleMenu={() => setIsMenuOpen((prev) => !prev)}
        onHaptic={triggerHaptic}
      />

      {/* Floating / Pinned Audio Banner when PC Audio is streaming to Mobile */}
      <AudioBanner
        isStreaming={isRelayStreaming}
        volume={relayVolume}
        latency={relayLatency}
        setVolume={setRelayVolume}
        onStop={stopAudioRelay}
        onHaptic={triggerHaptic}
      />

      {/* Main Touch Trackpad Surface with 1-Finger Scrollbar & Volume Strip */}
      <Trackpad
        send={send}
        onHaptic={triggerHaptic}
        sensitivity={sensitivity}
        scrollSensitivity={scrollSensitivity}
      />

      {/* Audio Hub Modal (Send Audio + AudioRelay) */}
      <AudioHubOverlay
        visible={isAudioHubOpen}
        onClose={() => setIsAudioHubOpen(false)}
        initialTab={audioInitialTab}
        send={send}
        sendRaw={sendRaw}
        onHaptic={triggerHaptic}
        isSendingAudio={isSendingAudio}
        setIsSendingAudio={setIsSendingAudio}
        isRelayStreaming={isRelayStreaming}
        relayVolume={relayVolume}
        relayLatency={relayLatency}
        setRelayVolume={setRelayVolume}
        toggleAudioRelay={toggleAudioRelay}
        startAudioRelay={startAudioRelay}
        stopAudioRelay={stopAudioRelay}
      />

      {/* Meeting Camera / PC Webcam Modal */}
      <CamOverlay
        visible={isCamOverlayOpen}
        onClose={() => setIsCamOverlayOpen(false)}
        sendRaw={sendRaw}
        send={send}
      />

      {/* Virtual Keyboard Modal */}
      <VirtualKeyboard
        visible={isKeyboardOpen}
        onClose={() => setIsKeyboardOpen(false)}
        send={send}
        onHaptic={triggerHaptic}
        registerListener={registerListener}
      />

      {/* Drawer Menu */}
      <DrawerMenu
        visible={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        send={send}
        sensitivity={sensitivity}
        setSensitivity={setSensitivity}
        scrollSensitivity={scrollSensitivity}
        setScrollSensitivity={setScrollSensitivity}
        isSendingAudio={isSendingAudio}
        onOpenSendAudio={() => {
          setIsMenuOpen(false);
          setAudioInitialTab('send');
          setIsAudioHubOpen(true);
        }}
        isRelayStreaming={isRelayStreaming}
        onToggleAudioRelay={toggleAudioRelay}
        onOpenAudioRelay={() => {
          setIsMenuOpen(false);
          setAudioInitialTab('relay');
          setIsAudioHubOpen(true);
        }}
        relayVolume={relayVolume}
        setRelayVolume={setRelayVolume}
      />
    </main>
  );
}
