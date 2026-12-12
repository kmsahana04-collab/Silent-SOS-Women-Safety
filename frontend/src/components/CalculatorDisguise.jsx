import React, { useCallback, useEffect, useRef, useState } from 'react';

const BUTTON_ROWS = [
  [
    { label: 'AC', type: 'fn' },
    { label: '+/-', type: 'fn' },
    { label: '%', type: 'fn' },
    { label: '÷', type: 'op' },
  ],
  [
    { label: '7', type: 'num' },
    { label: '8', type: 'num' },
    { label: '9', type: 'num' },
    { label: '×', type: 'op' },
  ],
  [
    { label: '4', type: 'num' },
    { label: '5', type: 'num' },
    { label: '6', type: 'num' },
    { label: '-', type: 'op' },
  ],
  [
    { label: '1', type: 'num' },
    { label: '2', type: 'num' },
    { label: '3', type: 'num' },
    { label: '+', type: 'op' },
  ],
  [
    { label: '0', type: 'num', wide: true },
    { label: '.', type: 'num' },
    { label: '=', type: 'eq' },
  ],
];

function compute(a, b, op) {
  const x = parseFloat(a);
  const y = parseFloat(b);
  if (Number.isNaN(x) || Number.isNaN(y)) return '0';
  let result = 0;
  switch (op) {
    case '+':
      result = x + y;
      break;
    case '-':
      result = x - y;
      break;
    case '×':
      result = x * y;
      break;
    case '÷':
      if (y === 0) return 'Error';
      result = x / y;
      break;
    default:
      return String(b);
  }
  const rounded = Math.round(result * 1e9) / 1e9;
  return String(rounded);
}

export default function CalculatorDisguise({ onUnlock }) {
  const [display, setDisplay] = useState('0');
  const [prevValue, setPrevValue] = useState(null);
  const [operator, setOperator] = useState(null);
  const [waitingForNext, setWaitingForNext] = useState(false);
  const [expression, setExpression] = useState('');
  const keyBufferRef = useRef([]);

  const handlePress = useCallback(
    (label) => {
      // Secret return gesture: typing 112= (either as display "112" + "=" or sequential keys 1,1,2,=)
      const nextBuffer = [...keyBufferRef.current, label].slice(-4);
      keyBufferRef.current = nextBuffer;
      if (nextBuffer.join('') === '112=' || (label === '=' && display === '112' && !operator)) {
        onUnlock();
        return;
      }

      if (label === 'AC') {
        setDisplay('0');
        setPrevValue(null);
        setOperator(null);
        setWaitingForNext(false);
        setExpression('');
        return;
      }

      if (label === '+/-') {
        if (display === '0' || display === 'Error') return;
        setDisplay(display.startsWith('-') ? display.slice(1) : `-${display}`);
        return;
      }

      if (label === '%') {
        const val = parseFloat(display);
        if (!Number.isNaN(val)) {
          setDisplay(String(Math.round((val / 100) * 1e9) / 1e9));
        }
        return;
      }

      if (['+', '-', '×', '÷'].includes(label)) {
        if (operator && !waitingForNext && prevValue !== null) {
          const result = compute(prevValue, display, operator);
          setDisplay(result);
          setPrevValue(result);
          setExpression(`${result} ${label}`);
        } else {
          setPrevValue(display);
          setExpression(`${display} ${label}`);
        }
        setOperator(label);
        setWaitingForNext(true);
        return;
      }

      if (label === '=') {
        if (operator && prevValue !== null) {
          const result = compute(prevValue, display, operator);
          setExpression(`${prevValue} ${operator} ${display} =`);
          setDisplay(result);
          setPrevValue(null);
          setOperator(null);
          setWaitingForNext(true);
        }
        return;
      }

      if (label === '.') {
        if (waitingForNext) {
          setDisplay('0.');
          setWaitingForNext(false);
          return;
        }
        if (!display.includes('.')) {
          setDisplay(`${display}.`);
        }
        return;
      }

      // Digit 0-9
      if (waitingForNext || display === '0' || display === 'Error') {
        setDisplay(label);
        setWaitingForNext(false);
      } else if (display.length < 12) {
        setDisplay(`${display}${label}`);
      }
    },
    [display, operator, prevValue, waitingForNext, onUnlock]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      const map = {
        '*': '×',
        '/': '÷',
        Enter: '=',
        Escape: 'AC',
      };
      const mapped = map[e.key] || e.key;
      if (/^[0-9.+\-%=]$/.test(mapped) || ['×', '÷', 'AC'].includes(mapped)) {
        e.preventDefault();
        handlePress(mapped);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePress]);

  return (
    <div className="calc-shell" role="application" aria-label="Calculator">
      <div className="calc-topbar">
        <span className="calc-mode-label">Standard</span>
        <span className="calc-history">{expression || '\u00A0'}</span>
      </div>

      <div className="calc-display" data-testid="calc-display">
        {display}
      </div>

      <div className="calc-grid">
        {BUTTON_ROWS.map((row, rIdx) => (
          <div className="calc-row" key={rIdx}>
            {row.map((btn) => {
              const isActiveOp = operator === btn.label && waitingForNext;
              return (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => handlePress(btn.label)}
                  className={`calc-btn calc-btn--${btn.type} ${btn.wide ? 'calc-btn--wide' : ''} ${
                    isActiveOp ? 'calc-btn--op-active' : ''
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
