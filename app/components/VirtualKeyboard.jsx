'use client';
import { useState, useRef, useEffect } from 'react';
import { CornerDownLeft, Delete, ArrowLeft, ArrowUp, ArrowDown, ArrowRight } from 'lucide-react';
import { Modal } from './ui/Modal';
import { KeyCap } from './ui/KeyCap';

export function VirtualKeyboard({ visible, onClose, send, onHaptic, registerListener }) {
  const [inputText, setInputText] = useState('');
  const [focusedTextOnPc, setFocusedTextOnPc] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (visible && inputRef.current) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [visible]);

  useEffect(() => {
    if (!registerListener) return;
    const unregister = registerListener('text_focus', (data) => {
      if (data && typeof data.text === 'string') {
        setFocusedTextOnPc(data.text);
      }
    });
    return unregister;
  }, [registerListener]);

  const handleInputChange = (e) => {
    const val = e.target.value;
    const diff = val.length - inputText.length;

    if (diff > 0) {
      const added = val.slice(inputText.length);
      send({ type: 'keyboard_type', text: added });
    } else if (diff < 0) {
      for (let i = 0; i < Math.abs(diff); i++) {
        send({ type: 'keyboard_key', key: 'Backspace' });
      }
    }
    setInputText(val);
    if (onHaptic) onHaptic(10);
  };

  const sendSpecialKey = (key) => {
    send({ type: 'keyboard_key', key });
  };

  const sendCombination = (keys) => {
    send({ type: 'keyboard_combination', keys });
  };

  return (
    <Modal visible={visible} onClose={onClose} title="⌨️ PC Keyboard & Text Input">
      {/* PC Focus Text preview */}
      {focusedTextOnPc && (
        <div style={{
          fontSize: '11px',
          color: 'var(--text-muted)',
          background: 'rgba(0,0,0,0.4)',
          padding: '4px 8px',
          borderRadius: '6px',
          marginBottom: '8px',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }}>
          PC Text: <span style={{ color: 'var(--text-primary)' }}>{focusedTextOnPc}</span>
        </div>
      )}

      {/* Mobile Input Field */}
      <div style={{ position: 'relative', marginBottom: '12px' }}>
        <input
          ref={inputRef}
          type="text"
          value={inputText}
          onChange={handleInputChange}
          placeholder="Tap here to type on PC..."
          style={{
            width: '100%',
            height: '42px',
            background: 'rgba(0, 0, 0, 0.45)',
            border: '1px solid var(--border-focus)',
            borderRadius: '10px',
            padding: '0 12px',
            color: '#fff',
            fontSize: '14px',
            outline: 'none',
            boxShadow: 'var(--shadow-glow)'
          }}
        />
        {inputText && (
          <button
            onClick={() => setInputText('')}
            style={{
              position: 'absolute',
              right: '8px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            Clear
          </button>
        )}
      </div>

      {/* Row 1: Special PC Keys */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
        <KeyCap label="Esc" onClick={() => sendSpecialKey('Escape')} onHaptic={onHaptic} />
        <KeyCap label="Tab" onClick={() => sendSpecialKey('Tab')} onHaptic={onHaptic} />
        <KeyCap label="Win" onClick={() => sendSpecialKey('LWin')} onHaptic={onHaptic} />
        <KeyCap label="Copy" onClick={() => sendCombination(['Control', 'c'])} onHaptic={onHaptic} />
        <KeyCap label="Paste" onClick={() => sendCombination(['Control', 'v'])} onHaptic={onHaptic} />
      </div>

      {/* Row 2: Backspace, Enter, Arrows */}
      <div style={{ display: 'flex', gap: '6px' }}>
        <KeyCap
          label="Backspace"
          icon={Delete}
          onClick={() => sendSpecialKey('Backspace')}
          onHaptic={onHaptic}
          flex={1.2}
        />
        <KeyCap
          label="Enter"
          icon={CornerDownLeft}
          onClick={() => sendSpecialKey('Enter')}
          onHaptic={onHaptic}
          flex={1.2}
          accent={true}
        />
        <KeyCap icon={ArrowLeft} onClick={() => sendSpecialKey('ArrowLeft')} onHaptic={onHaptic} flex={0.8} />
        <KeyCap icon={ArrowUp} onClick={() => sendSpecialKey('ArrowUp')} onHaptic={onHaptic} flex={0.8} />
        <KeyCap icon={ArrowDown} onClick={() => sendSpecialKey('ArrowDown')} onHaptic={onHaptic} flex={0.8} />
        <KeyCap icon={ArrowRight} onClick={() => sendSpecialKey('ArrowRight')} onHaptic={onHaptic} flex={0.8} />
      </div>
    </Modal>
  );
}
