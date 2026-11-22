/**
 * mic.js - WO Mic (Wireless PC Microphone) & Voice Dictation Controller
 */
(function (window) {
  'use strict';

  function initMic() {
    const micToggleBtn = document.getElementById('mic-toggle-btn');
    const speechOverlay = document.getElementById('speech-overlay');
    const speechText = document.getElementById('speech-text');
    const speechModeBadge = document.getElementById('speech-mode-badge');
    const micModeToggle = document.getElementById('mic-mode-toggle');
    const micLevelContainer = document.getElementById('mic-level-container');
    const micLevelBar = document.getElementById('mic-level-bar');
    const speechLangBtn = document.getElementById('speech-lang-btn');
    const speechCloseBtn = document.getElementById('speech-close-btn');
    const speechEnterBtn = document.getElementById('speech-enter-btn');
    const speechWinHBtn = document.getElementById('speech-winh-btn');

    if (!micToggleBtn) return;

    let isRecording = false;
    let currentMode = 'womic'; // Default to Direct Live PC Microphone (Antigravity Voice)! No text conversion.

    // WO Mic Audio Streaming State
    let audioContext = null;
    let mediaStream = null;
    let scriptProcessor = null;
    let audioSource = null;

    // Dictation State
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    let currentLang = 'en-US'; // 'en-US' | 'bn-BD'

    const isSecureOrigin = window.isSecureContext || window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

    function updateModeUI() {
      if (currentMode === 'womic') {
        if (speechModeBadge) speechModeBadge.textContent = '🎙️ DIRECT PC MIC (ANTIGRAVITY)';
        if (micModeToggle) micModeToggle.textContent = 'Mode: Direct Voice';
        if (micLevelContainer) micLevelContainer.style.display = 'block';
        if (speechLangBtn) speechLangBtn.style.display = 'none';
        if (speechText) speechText.textContent = isRecording ? 'Streaming live voice to PC & Antigravity...' : 'Tap to start direct voice';
      } else {
        if (speechModeBadge) speechModeBadge.textContent = 'TEXT TYPING (SPEECH-TO-TEXT)';
        if (micModeToggle) micModeToggle.textContent = 'Mode: Text Typing';
        if (micLevelContainer) micLevelContainer.style.display = 'none';
        if (speechLangBtn) speechLangBtn.style.display = 'block';
        if (speechText) speechText.textContent = isRecording ? 'Listening... Speak now' : 'Tap to start dictation';
      }
    }

    function setRecordingUI(active) {
      isRecording = active;
      const cardMic = document.getElementById('card-mic');
      const menuMicMeter = document.getElementById('menu-mic-meter');
      const menuMicBar = document.getElementById('menu-mic-bar');

      if (active) {
        micToggleBtn.classList.add('recording');
        if (speechOverlay) speechOverlay.classList.add('visible');
        if (cardMic) cardMic.classList.add('active-mic');
        if (menuMicMeter) menuMicMeter.style.display = 'block';
      } else {
        micToggleBtn.classList.remove('recording');
        if (speechOverlay) speechOverlay.classList.remove('visible');
        if (micLevelBar) micLevelBar.style.width = '0%';
        if (menuMicBar) menuMicBar.style.width = '0%';
        if (cardMic) cardMic.classList.remove('active-mic');
        if (menuMicMeter) menuMicMeter.style.display = 'none';
      }
      updateModeUI();
    }

    // --- WO Mic: Wireless Audio Streaming ---
    async function startWoMic() {
      if (!isSecureOrigin) {
        if (confirm('Microphone access requires HTTPS on mobile browsers. Switch to HTTPS (Port 3443) now?')) {
          window.location.href = `https://${window.location.hostname}:3443${window.location.pathname}${window.location.search}`;
        }
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Microphone access is not supported on this browser or connection. Please use HTTPS (Port 3443).');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            sampleRate: 16000,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });

        mediaStream = stream;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        audioContext = new AudioCtx({ sampleRate: 16000 });
        audioSource = audioContext.createMediaStreamSource(stream);

        // Downsample audio buffer to exact 16000 Hz 16-bit PCM Mono with 1.4x gain boost
        function downsampleTo16k(channelData, sourceSampleRate) {
          const BOOST = 1.4;
          if (sourceSampleRate === 16000) {
            const pcm16 = new Int16Array(channelData.length);
            for (let i = 0; i < channelData.length; i++) {
              let s = Math.max(-1, Math.min(1, channelData[i] * BOOST));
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
        }

        // Buffer size 2048 gives smooth streaming without audio glitches
        scriptProcessor = audioContext.createScriptProcessor(2048, 1, 1);
        const actualSampleRate = audioContext.sampleRate || 16000;

        scriptProcessor.onaudioprocess = (e) => {
          if (!isRecording) return;
          const inputData = e.inputBuffer.getChannelData(0);

          // Mute output buffer to prevent phone speaker feedback / echo cancellation
          try {
            const outputData = e.outputBuffer.getChannelData(0);
            outputData.fill(0);
          } catch (_) {}

          let sum = 0;
          for (let i = 0; i < inputData.length; i++) {
            sum += inputData[i] * inputData[i];
          }

          // Live audio VU level meter calculation
          const rms = Math.sqrt(sum / inputData.length);
          const percent = Math.min(100, Math.round(rms * 450));
          if (micLevelBar) {
            micLevelBar.style.width = percent + '%';
          }
          const menuMicBar = document.getElementById('menu-mic-bar');
          if (menuMicBar) {
            menuMicBar.style.width = percent + '%';
          }

          // Convert to 16000Hz PCM Int16
          const pcm16 = downsampleTo16k(inputData, actualSampleRate);

          // Send raw PCM binary over WebSocket to server.js -> controller.exe
          window.AppConnection.sendRaw(pcm16.buffer);
        };

        audioSource.connect(scriptProcessor);
        scriptProcessor.connect(audioContext.destination);

        setRecordingUI(true);
        window.AppState.haptic(30);
      } catch (err) {
        console.error('[WO Mic Error]', err);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          alert('Microphone permission denied. Please allow microphone access in your browser.');
        } else if (!isSecureOrigin) {
          alert('Mobile browsers require HTTPS to stream microphone audio. Please switch to HTTPS (Port 3443).');
        } else {
          alert('Could not start WO Mic: ' + err.message);
        }
        stopWoMic();
      }
    }

    function stopWoMic() {
      if (scriptProcessor) {
        try { scriptProcessor.disconnect(); } catch (_) {}
        scriptProcessor = null;
      }
      if (audioSource) {
        try { audioSource.disconnect(); } catch (_) {}
        audioSource = null;
      }
      if (audioContext) {
        try { audioContext.close(); } catch (_) {}
        audioContext = null;
      }
      if (mediaStream) {
        try {
          mediaStream.getTracks().forEach((track) => track.stop());
        } catch (_) {}
        mediaStream = null;
      }
      setRecordingUI(false);
      window.AppState.haptic(20);
    }

    // --- Voice Dictation (Speech-to-Text) ---
    function setupDictation() {
      if (!SpeechRecognition) return null;

      try {
        const r = new SpeechRecognition();
        r.continuous = true;
        r.interimResults = true;
        r.lang = currentLang;

        r.onstart = () => {
          setRecordingUI(true);
          window.AppState.haptic(30);
        };

        r.onresult = (event) => {
          let interimTranscript = '';
          let finalTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript;
            } else {
              interimTranscript += transcript;
            }
          }

          if (speechText) {
            speechText.textContent = (finalTranscript || interimTranscript) || 'Listening...';
          }

          if (finalTranscript.trim().length > 0) {
            window.AppConnection.send({
              type: 'keyboard_type',
              text: finalTranscript.trim() + ' '
            });
            window.AppState.haptic(20);
          }
        };

        r.onerror = (e) => {
          if (e.error === 'not-allowed') {
            alert('Microphone permission denied.');
            stopDictation();
          } else if (e.error === 'network' && !isSecureOrigin) {
            alert('Speech Recognition requires HTTPS (Port 3443).');
            stopDictation();
          }
        };

        r.onend = () => {
          if (isRecording && currentMode === 'dictation') {
            try { r.start(); } catch (_) { setRecordingUI(false); }
          } else {
            setRecordingUI(false);
          }
        };

        return r;
      } catch (_) {
        return null;
      }
    }

    function startDictation() {
      if (!SpeechRecognition) {
        window.AppConnection.send({ type: 'keyboard_key', key: 'WinH' });
        window.AppState.haptic(40);
        alert('Web Speech API not supported. Triggered Windows Voice Typing (Win + H) on your PC screen.');
        return;
      }

      if (!recognition) {
        recognition = setupDictation();
      }

      if (recognition) {
        recognition.lang = currentLang;
        try {
          isRecording = true;
          recognition.start();
        } catch (_) {
          try {
            recognition.stop();
            recognition.start();
          } catch (e) {
            console.warn(e);
          }
        }
      }
    }

    function stopDictation() {
      if (recognition) {
        try { recognition.stop(); } catch (_) {}
      }
      setRecordingUI(false);
      window.AppState.haptic(20);
    }

    // Toggle master mic state
    function toggleRecording() {
      window.AppState.requestWakeLock();
      if (isRecording) {
        if (currentMode === 'womic') stopWoMic();
        else stopDictation();
      } else {
        if (currentMode === 'womic') startWoMic();
        else startDictation();
      }
    }

    // Mode Toggle Button (WO Mic vs Voice Typing)
    if (micModeToggle) {
      micModeToggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const wasRecording = isRecording;
        if (isRecording) {
          if (currentMode === 'womic') stopWoMic();
          else stopDictation();
        }

        currentMode = currentMode === 'womic' ? 'dictation' : 'womic';
        updateModeUI();
        window.AppState.haptic(15);

        if (wasRecording) {
          setTimeout(toggleRecording, 200);
        }
      });
    }

    // Header Mic Toggle Button
    micToggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleRecording();
    });

    // Close Button on overlay
    if (speechCloseBtn) {
      speechCloseBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (currentMode === 'womic') stopWoMic();
        else stopDictation();
      });
    }

    // Send Enter Key to PC Button
    if (speechEnterBtn) {
      speechEnterBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.AppState.requestWakeLock();
        window.AppState.haptic(25);
        window.AppConnection.send({ type: 'keyboard_key', key: 'Enter' });
      });
    }

    // Trigger Win + H Voice Typing on PC Button
    if (speechWinHBtn) {
      speechWinHBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.AppState.requestWakeLock();
        window.AppState.haptic(35);
        window.AppConnection.send({ type: 'keyboard_key', key: 'WinH' });
      });
    }

    // Dictation Language Switcher (EN vs বাংলা)
    if (speechLangBtn) {
      speechLangBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        currentLang = currentLang === 'en-US' ? 'bn-BD' : 'en-US';
        speechLangBtn.textContent = currentLang === 'en-US' ? 'EN' : 'বাংলা';
        window.AppState.haptic(15);

        if (recognition) {
          recognition.lang = currentLang;
          if (isRecording && currentMode === 'dictation') {
            stopDictation();
            setTimeout(startDictation, 200);
          }
        }
      });
    }

    updateModeUI();
  }

  window.MicModule = { init: initMic };
})(window);
