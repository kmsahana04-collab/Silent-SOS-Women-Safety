import React, { useEffect, useRef, useState } from 'react';
import { Phone, PhoneIncoming, PhoneOff, Timer, Volume2, MicOff, Grid } from 'lucide-react';
import { playFakeVoicePrompt, startFakeRingtone, stopFakeRingtone } from '../utils/audioUtils';

const CALLERS = [
  { name: 'Amma ❤️', label: 'Mobile • Bengaluru', initial: 'A', script: 'Hello Sahana, I am waiting outside the gate, come fast' },
  { name: 'Appa', label: 'Mobile • Home', initial: 'A', script: 'Hello Sahana, I just parked near the main road gate, walk out now' },
  { name: 'Divya (Hostel)', label: 'Mobile • PG', initial: 'D', script: 'Hey Sahana, I am standing right outside the bus stop, come fast' },
];

function formatCallTime(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function FakeCall() {
  const [selectedCaller, setSelectedCaller] = useState(CALLERS[0]);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'countdown' | 'ringing' | 'active'
  const [countdown, setCountdown] = useState(0);
  const [callSeconds, setCallSeconds] = useState(0);
  const [isSpeaker, setIsSpeaker] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const stopVoiceRef = useRef(null);

  // Handle 5-second delay countdown
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown <= 0) {
      setPhase('ringing');
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  // Handle ringtone lifecycle
  useEffect(() => {
    if (phase === 'ringing') {
      startFakeRingtone();
    } else {
      stopFakeRingtone();
    }
    return () => stopFakeRingtone();
  }, [phase]);

  // Handle active call timer & voice prompt
  useEffect(() => {
    if (phase !== 'active') return;
    setCallSeconds(0);
    stopVoiceRef.current = playFakeVoicePrompt(selectedCaller.script);
    const interval = setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);

    return () => {
      clearInterval(interval);
      if (stopVoiceRef.current) {
        stopVoiceRef.current();
        stopVoiceRef.current = null;
      }
    };
  }, [phase, selectedCaller]);

  const handleDeclineOrEnd = () => {
    stopFakeRingtone();
    if (stopVoiceRef.current) {
      stopVoiceRef.current();
      stopVoiceRef.current = null;
    }
    setPhase('idle');
    setCountdown(0);
    setCallSeconds(0);
  };

  if (phase === 'ringing') {
    return (
      <div className="call-screen call-screen--ringing">
        <div className="call-top-meta">
          <span className="call-badge">Incoming Call</span>
          <div className="call-avatar-ring">
            <div className="call-avatar">{selectedCaller.initial}</div>
          </div>
          <h2 className="call-name">{selectedCaller.name}</h2>
          <p className="call-sub">{selectedCaller.label}</p>
        </div>

        <div className="call-actions-row">
          <div className="call-action-col">
            <button
              type="button"
              className="call-circle-btn call-circle-btn--decline"
              onClick={handleDeclineOrEnd}
              aria-label="Decline Call"
            >
              <PhoneOff size={26} />
            </button>
            <span className="call-action-label">Decline</span>
          </div>

          <div className="call-action-col">
            <button
              type="button"
              className="call-circle-btn call-circle-btn--accept"
              onClick={() => setPhase('active')}
              aria-label="Accept Call"
            >
              <Phone size={26} />
            </button>
            <span className="call-action-label">Accept</span>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'active') {
    return (
      <div className="call-screen call-screen--active">
        <div className="call-top-meta">
          <span className="call-timer-pill">{formatCallTime(callSeconds)}</span>
          <div className="call-avatar call-avatar--solid">{selectedCaller.initial}</div>
          <h2 className="call-name">{selectedCaller.name}</h2>
          <p className="call-sub">Connected • HD Voice</p>

          <div className="voice-transcript-box">
            <div className="voice-transcript-label">
              <Volume2 size={14} /> Voice Playing:
            </div>
            <p className="voice-transcript-text">&ldquo;{selectedCaller.script}&rdquo;</p>
            <button
              type="button"
              className="mini-replay-btn"
              onClick={() => {
                if (stopVoiceRef.current) stopVoiceRef.current();
                stopVoiceRef.current = playFakeVoicePrompt(selectedCaller.script);
              }}
            >
              Replay Voice Prompt
            </button>
          </div>
        </div>

        <div className="call-controls-grid">
          <button
            type="button"
            className={`call-util-btn ${isMuted ? 'call-util-btn--on' : ''}`}
            onClick={() => setIsMuted(!isMuted)}
          >
            <MicOff size={20} />
            <span>Mute</span>
          </button>
          <button type="button" className="call-util-btn">
            <Grid size={20} />
            <span>Keypad</span>
          </button>
          <button
            type="button"
            className={`call-util-btn ${isSpeaker ? 'call-util-btn--on' : ''}`}
            onClick={() => setIsSpeaker(!isSpeaker)}
          >
            <Volume2 size={20} />
            <span>Speaker</span>
          </button>
        </div>

        <div className="call-end-wrap">
          <button
            type="button"
            className="call-circle-btn call-circle-btn--decline"
            onClick={handleDeclineOrEnd}
            aria-label="End Call"
          >
            <PhoneOff size={26} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div className="section-intro">
        <h2 className="page-title">Fake Call Escape</h2>
        <p className="page-subtitle">
          Trigger a realistic incoming call with comforting voice audio so you can safely walk away from uncomfortable situations.
        </p>
      </div>

      <div className="card">
        <label className="field-label">Select Caller Persona</label>
        <div className="caller-list">
          {CALLERS.map((c) => (
            <button
              key={c.name}
              type="button"
              className={`caller-option ${selectedCaller.name === c.name ? 'caller-option--active' : ''}`}
              onClick={() => setSelectedCaller(c)}
            >
              <div className="caller-option-avatar">{c.initial}</div>
              <div className="caller-option-info">
                <div className="caller-option-name">{c.name}</div>
                <div className="caller-option-sub">&ldquo;{c.script}&rdquo;</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {phase === 'countdown' ? (
        <div className="card countdown-card">
          <Timer size={28} color="#E11D48" />
          <div className="countdown-number">{countdown}s</div>
          <p className="countdown-text">Lock or lower your phone — incoming call rings in {countdown} seconds.</p>
          <button type="button" className="btn-secondary" onClick={handleDeclineOrEnd}>
            Cancel Timer
          </button>
        </div>
      ) : (
        <div className="fake-call-cta-stack">
          <button type="button" className="btn-primary-crimson" onClick={() => setPhase('ringing')}>
            <PhoneIncoming size={18} />
            Trigger Fake Call Now
          </button>
          <button
            type="button"
            className="btn-navy-outline"
            onClick={() => {
              setCountdown(5);
              setPhase('countdown');
            }}
          >
            <Timer size={18} />
            Schedule 5-Second Delay
          </button>
        </div>
      )}
    </div>
  );
}
