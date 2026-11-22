/**
 * keyboard.js - Virtual Keyboard Live Typing Streaming & Action Keys
 * With PC Text Focus Auto-Open, Visible Live Typing Box & Full Mobile Backspace Support
 */
(function (window) {
  'use strict';

  function initKeyboard() {
    const liveTypeInput = document.getElementById('live-type-input');
    const btnClearType = document.getElementById('btn-clear-type');
    const kbLiveHint = document.getElementById('kb-live-hint');
    const kbCharCount = document.getElementById('kb-char-count');

    if (!liveTypeInput) return;

    let lastVal = '';
    let isComposing = false;

    function updateCharCount() {
      if (kbCharCount) {
        const count = liveTypeInput.value.length;
        kbCharCount.textContent = `${count} char${count === 1 ? '' : 's'}`;
      }
    }

    // Clear Button (✕) to Reset Text Box
    if (btnClearType) {
      btnClearType.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        liveTypeInput.value = '';
        lastVal = '';
        updateCharCount();
        liveTypeInput.focus();
      });
    }

    // Mobile Virtual Keyboard IME Composition Support (for Gboard, SwiftKey, CJK, etc.)
    liveTypeInput.addEventListener('compositionstart', () => {
      isComposing = true;
    });

    liveTypeInput.addEventListener('compositionend', (e) => {
      isComposing = false;
      const currentVal = liveTypeInput.value;
      if (e.data) {
        window.AppConnection.send({ type: 'keyboard_type', text: e.data });
      } else if (currentVal.length > lastVal.length) {
        const added = currentVal.slice(lastVal.length);
        window.AppConnection.send({ type: 'keyboard_type', text: added });
      }
      lastVal = currentVal;
      updateCharCount();
    });

    function resetState() {
      if (liveTypeInput) {
        liveTypeInput.value = '';
        lastVal = '';
        updateCharCount();
      }
    }

    // Expose methods on KeyboardModule
    window.KeyboardModule = window.KeyboardModule || {};
    window.KeyboardModule.resetState = resetState;
    window.KeyboardModule.focusInput = function () {
      if (liveTypeInput) {
        try {
          liveTypeInput.focus();
          liveTypeInput.selectionStart = liveTypeInput.selectionEnd = liveTypeInput.value.length;
        } catch (_) {}
      }
    };

    // Special Keys (Tab, Esc, Enter, Backspace) on keydown
    liveTypeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        window.AppConnection.send({ type: 'keyboard_key', key: 'Tab' });
      } else if (e.key === 'Escape') {
        e.preventDefault();
        window.AppConnection.send({ type: 'keyboard_key', key: 'Escape' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        window.AppConnection.send({ type: 'keyboard_key', key: 'Enter' });
        resetState();
      } else if (e.key === 'Backspace' || e.keyCode === 8) {
        // If the box is already empty when backspace is pressed, still send Backspace to PC!
        if (liveTypeInput.value.length === 0) {
          window.AppConnection.send({ type: 'keyboard_key', key: 'Backspace' });
        }
      }
    });

    // Real-Time Direct Keystroke Streaming with Full Backspace Support
    liveTypeInput.addEventListener('input', (e) => {
      if (isComposing) return;

      const currentVal = liveTypeInput.value;

      // 1. Backspace / Deletion Handling
      if (e.inputType === 'deleteContentBackward' || e.inputType === 'deleteContentForward' || currentVal.length < lastVal.length) {
        const deleteCount = Math.max(1, lastVal.length - currentVal.length);
        for (let i = 0; i < deleteCount; i++) {
          window.AppConnection.send({ type: 'keyboard_key', key: 'Backspace' });
        }
        lastVal = currentVal;
        updateCharCount();
        return;
      }

      // 2. Enter / Line Break Handling
      if (e.inputType === 'insertLineBreak') {
        window.AppConnection.send({ type: 'keyboard_key', key: 'Enter' });
        resetState();
        return;
      }

      // 3. New Characters Added (Typing or Pasting)
      if (currentVal.length > lastVal.length) {
        if (currentVal.startsWith(lastVal)) {
          // Standard typing at the end of input
          const addedText = currentVal.slice(lastVal.length);
          window.AppConnection.send({ type: 'keyboard_type', text: addedText });
        } else {
          // Typed in middle or replaced selection: send e.data or diff
          const added = (e.data !== null && e.data !== undefined) ? e.data : currentVal.slice(lastVal.length);
          if (added) {
            window.AppConnection.send({ type: 'keyboard_type', text: added });
          }
        }
      } else if (currentVal !== lastVal && e.data) {
        // Character substitution (e.g. autocorrect)
        window.AppConnection.send({ type: 'keyboard_type', text: e.data });
      }

      lastVal = currentVal;
      updateCharCount();
    });

    // Quick Action Keys (Esc, Tab, Space, Backspace, Enter, Arrows)
    const actionKeys = document.querySelectorAll('.kb-key-btn');
    actionKeys.forEach((btn) => {
      const key = btn.dataset.key;
      if (!key) return;

      const handleKeyPress = (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('key-pressed');
        window.AppConnection.send({ type: 'keyboard_key', key: key });

        // If Backspace key on UI was pressed, also update input field if it has text
        if (key === 'Backspace' && liveTypeInput.value.length > 0) {
          liveTypeInput.value = liveTypeInput.value.slice(0, -1);
          lastVal = liveTypeInput.value;
          updateCharCount();
        } else if (key === 'Enter') {
          resetState();
        }

        setTimeout(() => {
          btn.classList.remove('key-pressed');
        }, 100);
      };

      btn.addEventListener('touchstart', handleKeyPress, { passive: false });
      btn.addEventListener('mousedown', handleKeyPress);
    });

    // Auto-Open Keyboard when PC focuses a Text Area / Input Field
    window.AppConnection.onMessage((msg) => {
      if (msg && msg.type === 'text_focus') {
        console.log('[Keyboard] PC text field focused! Pre-filling text:', msg.text);

        // 1. Automatically open the Keyboard drawer
        if (window.PanelsModule && window.PanelsModule.openKeyboard) {
          window.PanelsModule.openKeyboard();
        }

        // 2. Pre-fill existing text from PC text field (if any)
        if (typeof msg.text === 'string' && msg.text.length > 0) {
          liveTypeInput.value = msg.text;
          lastVal = msg.text;
          updateCharCount();
        }

        // 3. Focus the input field to automatically trigger the mobile keyboard!
        setTimeout(() => {
          try {
            liveTypeInput.focus();
            liveTypeInput.selectionStart = liveTypeInput.selectionEnd = liveTypeInput.value.length;
          } catch (_) {}
        }, 60);

        // 4. Show friendly hint
        if (kbLiveHint) {
          kbLiveHint.textContent = '✨ PC text field focused! Type here:';
          setTimeout(() => {
            kbLiveHint.textContent = '⌨️ Real-time synced with PC';
          }, 3500);
        }
      }
    });
  }

  window.KeyboardModule = { 
    init: initKeyboard 
  };
})(window);
