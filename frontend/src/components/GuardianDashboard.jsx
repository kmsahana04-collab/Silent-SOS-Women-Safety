import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CheckCircle2,
  MapPin,
  Pause,
  Play,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Users,
  Volume2,
} from 'lucide-react';
import { api } from '../api';
import { NEARBY_VOLUNTEERS, TRUSTED_CONTACTS } from '../data/bengaluruData';
import { playSimulatedEvidenceClip } from '../utils/audioUtils';

function formatTime(isoString) {
  if (!isoString) return 'Just now';
  try {
    return new Date(isoString).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return 'Just now';
  }
}

export default function GuardianDashboard({ recordedAudioUrl, recordingSeconds, onPairAnother }) {
  const [alerts, setAlerts] = useState([]);
  const [helpJourneys, setHelpJourneys] = useState([]);
  const [linkedUsers, setLinkedUsers] = useState([]);
  const [dashboardError, setDashboardError] = useState('');
  const [serverAudioUrl, setServerAudioUrl] = useState(null);
  const fetchedAudioAlertIdRef = useRef(null);

  const activeAlert = alerts.find((a) => a.is_active) || null;
  const latestAlert = activeAlert || alerts[0] || null;

  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [dismissedHelpIds, setDismissedHelpIds] = useState([]);
  const audioContextRef = useRef(null);
  const alarmRef = useRef(null);
  const audioElRef = useRef(null);
  const stopSimAudioRef = useRef(null);

  const mapBoxRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(null);

  const stopEmergencyAlarm = useCallback(() => {
    if (alarmRef.current) {
      clearInterval(alarmRef.current);
      alarmRef.current = null;
    }
  }, []);

  const playEmergencyAlarm = useCallback(() => {
    if (alarmRef.current || !audioContextRef.current) return;
    const ctx = audioContextRef.current;

    const beep = () => {
      try {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.frequency.value = 880;
        gain.gain.value = 0.12;
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start();
        oscillator.stop(ctx.currentTime + 0.35);
      } catch {
        // ignore audio restriction errors
      }
    };

    beep();
    alarmRef.current = setInterval(beep, 800);
  }, []);

  const loadGuardianData = useCallback(async () => {
    try {
      const data = await api.getGuardianDashboard();
      setAlerts(data.alerts || []);
      setLinkedUsers(data.linked_users || []);
      const requests = (data.journeys || []).filter(
        (journey) => journey.status === 'help_requested' || journey.status === 'escalated'
      );
      setHelpJourneys(requests);
      setDashboardError('');
    } catch (error) {
      setDashboardError('Could not load guardian feed. Make sure your Guardian account is paired.');
    }
  }, []);

  useEffect(() => {
    loadGuardianData();
    const timer = setInterval(loadGuardianData, 2000);
    return () => clearInterval(timer);
  }, [loadGuardianData]);

  useEffect(() => {
    const hasNewEmergency = helpJourneys.some(
      (journey) => !dismissedHelpIds.includes(journey.id)
    );

    if ((hasNewEmergency || activeAlert) && soundEnabled) {
      playEmergencyAlarm();
    } else {
      stopEmergencyAlarm();
    }

    return () => stopEmergencyAlarm();
  }, [helpJourneys, activeAlert, soundEnabled, dismissedHelpIds, playEmergencyAlarm, stopEmergencyAlarm]);

  // Initialize Guardian mini-map
  useEffect(() => {
    if (!mapBoxRef.current || mapRef.current) return;

    const map = L.map(mapBoxRef.current, {
      center: [12.9756, 77.6066],
      zoom: 14,
      zoomControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(mapBoxRef.current);
    setTimeout(() => map.invalidateSize(), 120);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  // Update Sahana pin + nearby volunteers on Guardian map
  useEffect(() => {
    const map = mapRef.current;
    const group = markersRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const lat = latestAlert ? latestAlert.latitude : 12.9756;
    const lng = latestAlert ? latestAlert.longitude : 77.6066;

    // 1km safety radius circle
    L.circle([lat, lng], {
      radius: 950,
      color: activeAlert ? '#E11D48' : '#10B981',
      fillColor: activeAlert ? '#E11D48' : '#10B981',
      fillOpacity: 0.08,
      weight: 1.5,
      dashArray: '5, 5',
    }).addTo(group);

    // Sahana's live pin
    L.circleMarker([lat, lng], {
      radius: 10,
      fillColor: activeAlert ? '#E11D48' : '#0F172A',
      color: '#FFFFFF',
      weight: 3,
      fillOpacity: 1,
    })
      .bindPopup(
        `<strong>${latestAlert ? latestAlert.user_name : 'Sahana'}</strong><br/>${
          latestAlert ? latestAlert.location_name : 'MG Road'
        }`
      )
      .addTo(group);

    // Nearby volunteers within 1 km
    NEARBY_VOLUNTEERS.forEach((vol) => {
      L.circleMarker([lat + vol.offsetLat, lng + vol.offsetLng], {
        radius: 6.5,
        fillColor: '#10B981',
        color: '#FFFFFF',
        weight: 2,
        fillOpacity: 0.95,
      })
        .bindPopup(`<strong>${vol.name}</strong><br/>${vol.badge} (${vol.distance})`)
        .addTo(group);
    });

    map.setView([lat, lng], 14);
  }, [latestAlert, activeAlert]);

  useEffect(() => {
    if (!latestAlert?.has_audio || recordedAudioUrl) return;
    if (fetchedAudioAlertIdRef.current === latestAlert.id) return;
    fetchedAudioAlertIdRef.current = latestAlert.id;

    let cancelled = false;
    api
      .fetchSOSAudioBlobUrl(latestAlert.id)
      .then((url) => {
        if (!cancelled && url) setServerAudioUrl(url);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [latestAlert?.id, latestAlert?.has_audio, recordedAudioUrl]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      stopEmergencyAlarm();
      if (stopSimAudioRef.current) stopSimAudioRef.current();
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
    };
  }, [stopEmergencyAlarm]);

  const effectiveAudioUrl = recordedAudioUrl || serverAudioUrl;

  const toggleAudioPlay = () => {
    if (isPlayingAudio) {
      if (audioElRef.current) audioElRef.current.pause();
      if (stopSimAudioRef.current) {
        stopSimAudioRef.current();
        stopSimAudioRef.current = null;
      }
      setIsPlayingAudio(false);
      return;
    }

    setIsPlayingAudio(true);
    if (effectiveAudioUrl && audioElRef.current) {
      audioElRef.current.currentTime = 0;
      audioElRef.current.play().catch(() => {
        stopSimAudioRef.current = playSimulatedEvidenceClip(() => setIsPlayingAudio(false));
      });
    } else {
      stopSimAudioRef.current = playSimulatedEvidenceClip(() => setIsPlayingAudio(false));
    }
  };

  const handleResolve = async () => {
    if (!activeAlert || resolving) return;
    setResolving(true);
    try {
      await api.resolveGuardianAlert(activeAlert.id);
      stopEmergencyAlarm();
      await loadGuardianData();
    } catch {
      setDashboardError('Unable to resolve this SOS alert. Please try again.');
    } finally {
      setResolving(false);
    }
  };

  const enableEmergencySound = async () => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioCtx();
    }

    await audioContextRef.current.resume();
    setSoundEnabled(true);
  };

  const formattedTime = activeAlert ? formatTime(activeAlert.created_at) : '';
  const transitPart = activeAlert?.transit_info ? `, ${activeAlert.transit_info}` : '';

  return (
    <div className="page-stack">
      <div className="guardian-top-bar">
        <div>
          <div className="guardian-kicker">GUARDIAN / CONTROL ROOM MONITOR</div>
          <h2 className="guardian-title">Amma &amp; 112 Live Feed</h2>
        </div>
        <div className="polling-badge">
          <Radio size={13} className="pulse-icon" />
          <span>Live 2s Poll</span>
        </div>
      </div>

      {onPairAnother && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: '#475569' }}>
          <span>Linked devices: <strong>{linkedUsers.length}</strong></span>
          <button type="button" className="mini-toggle" onClick={onPairAnother}>
            + Pair Another User
          </button>
        </div>
      )}

      {dashboardError && <div className="error-text">{dashboardError}</div>}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button
          type="button"
          onClick={enableEmergencySound}
          style={{
            padding: '10px 14px',
            background: soundEnabled ? '#059669' : '#BE123C',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: '10px',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '12px',
          }}
        >
          {soundEnabled ? '🔊 Emergency Sound Enabled' : '🔔 Enable Emergency Sound'}
        </button>

        {helpJourneys.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setDismissedHelpIds(helpJourneys.map((journey) => journey.id));
              stopEmergencyAlarm();
            }}
            style={{
              padding: '10px 14px',
              background: '#059669',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '10px',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: '12px',
            }}
          >
            ✓ Stop Alarm
          </button>
        )}
      </div>

      {/* Emergency Journey Help Requests */}
      {helpJourneys.length > 0 && (
        <div
          style={{
            background: '#FFF1F2',
            border: '2px solid #E11D48',
            borderRadius: '14px',
            padding: '14px',
          }}
        >
          <h3 style={{ color: '#BE123C', marginBottom: 10, fontSize: 15 }}>
            🚨 EMERGENCY HELP REQUESTS ({helpJourneys.length})
          </h3>

          {helpJourneys.map((journey) => (
            <div
              key={journey.id}
              style={{
                background: '#FFFFFF',
                border: '1px solid #FDA4AF',
                borderRadius: '10px',
                padding: '12px',
                marginBottom: '8px',
                fontSize: 12.5,
              }}
            >
              <p>
                <strong>User:</strong> {journey.user_name}
              </p>
              <p>
                <strong>From:</strong> {journey.start_location}
              </p>
              <p>
                <strong>Destination:</strong> {journey.destination}
              </p>
              <p>
                <strong>Coordinates:</strong> {journey.start_latitude}, {journey.start_longitude}
              </p>
              <p style={{ color: '#BE123C', fontWeight: 'bold', margin: '6px 0' }}>
                {journey.status === 'escalated'
                  ? 'Overdue Journey — Missed Expected Check-In!'
                  : 'Immediate assistance required.'}
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    setDismissedHelpIds((ids) =>
                      ids.includes(journey.id) ? ids : [...ids, journey.id]
                    );
                  }}
                  style={{
                    background: '#0F172A',
                    color: 'white',
                    padding: '8px 12px',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    fontSize: 12,
                  }}
                >
                  Silence Alarm
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api.resolveGuardianJourney(journey.id).catch(() => {});
                    await loadGuardianData();
                  }}
                  style={{
                    background: '#059669',
                    color: 'white',
                    padding: '8px 12px',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    fontSize: 12,
                  }}
                >
                  ✓ Confirm Safe / Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active Urgent SOS Banner */}
      {activeAlert ? (
        <div className="urgent-sos-card">
          <div className="urgent-sos-header">
            <span className="urgent-pill">
              <ShieldAlert size={14} /> ACTIVE SILENT SOS
            </span>
            <span className="urgent-time">{formattedTime}</span>
          </div>
          <div className="urgent-headline">
            SOS! {activeAlert.user_name} is at {activeAlert.location_name}
            {transitPart}, {formattedTime}
          </div>
          <div className="urgent-coords">
            Lat {activeAlert.latitude.toFixed(4)}, Lng {activeAlert.longitude.toFixed(4)} • Disguise Mode: Active
          </div>

          <div className="urgent-actions">
            <button
              type="button"
              className="btn-resolve"
              onClick={handleResolve}
              disabled={resolving}
            >
              <CheckCircle2 size={15} />
              {resolving ? 'Updating...' : 'Mark Safe / Resolve'}
            </button>
          </div>
        </div>
      ) : (
        <div className="standby-card">
          <ShieldCheck size={22} color="#10B981" />
          <div>
            <div className="standby-title">All Clear — Monitoring Linked Account</div>
            <div className="standby-sub">
              Tap <strong>SILENT SOS</strong> on Sahana&apos;s phone to watch a real-time silent alert arrive here within 2 seconds.
            </div>
          </div>
        </div>
      )}

      {/* Live Map Pin */}
      <div className="card" style={{ padding: 10 }}>
        <div className="card-header-row" style={{ marginBottom: 8 }}>
          <span className="field-label" style={{ marginBottom: 0 }}>
            <MapPin size={14} color="#E11D48" /> Live Location &amp; 1 km Safety Mesh
          </span>
          <span className="mini-tag">{latestAlert ? latestAlert.location_name : 'MG Road'}</span>
        </div>
        <div ref={mapBoxRef} className="guardian-map-box" />
      </div>

      {/* Audio Evidence Player */}
      <div className="card">
        <div className="card-header-row">
          <span className="field-label" style={{ marginBottom: 0 }}>
            <Volume2 size={14} color="#E11D48" /> Silent Audio Evidence Buffer
          </span>
          <span className="audio-status-chip">
            {activeAlert ? activeAlert.audio_status : latestAlert?.audio_status || 'Standby'}
          </span>
        </div>

        <div className="audio-player-bar">
          <button
            type="button"
            className="audio-play-btn"
            onClick={toggleAudioPlay}
            aria-label={isPlayingAudio ? 'Pause evidence audio' : 'Play evidence audio'}
          >
            {isPlayingAudio ? <Pause size={16} /> : <Play size={16} />}
          </button>

          <div className="waveform-bars" aria-hidden="true">
            {[40, 75, 55, 90, 60, 45, 85, 70, 50, 80, 65, 95, 55, 70, 45].map((h, idx) => (
              <span
                key={idx}
                className={`waveform-bar ${isPlayingAudio ? 'waveform-bar--active' : ''}`}
                style={{ height: `${h}%`, animationDelay: `${idx * 70}ms` }}
              />
            ))}
          </div>

          <span className="audio-duration-text">
            {recordingSeconds > 0
              ? `${String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:${String(
                  recordingSeconds % 60
                ).padStart(2, '0')} / 02:00`
              : '02:00'}
          </span>
        </div>

        {effectiveAudioUrl && (
          <audio
            ref={audioElRef}
            src={effectiveAudioUrl}
            onEnded={() => setIsPlayingAudio(false)}
            style={{ display: 'none' }}
          />
        )}
      </div>

      {/* Police Control Room & Trusted Contacts (Demo) */}
      <div className="card">
        <div className="police-row">
          <div className="police-icon-box">
            <Siren size={18} color="#FFFFFF" />
          </div>
          <div style={{ flex: 1 }}>
            <div className="police-title">Police Control Room (112)</div>
            <div className="police-sub">
              {activeAlert
                ? 'DEMO: Beat Patrol #14 notified (external dispatch simulated)'
                : 'Demo Mode • External dispatch integration planned'}
            </div>
          </div>
          <span className={`status-badge ${activeAlert ? 'status-badge--red' : 'status-badge--emerald'}`}>
            {activeAlert ? 'DEMO ALERT' : 'DEMO'}
          </span>
        </div>

        <div className="divider-line" />

        <div className="field-label" style={{ marginBottom: 8 }}>
          Trusted Contacts (Demo Simulation)
        </div>
        <div className="contact-list">
          {TRUSTED_CONTACTS.map((c) => (
            <div className="contact-row" key={c.name}>
              <div>
                <div className="contact-name">{c.name}</div>
                <div className="contact-sub">
                  {c.role} • {c.phone}
                </div>
              </div>
              <span className={`contact-status ${activeAlert ? 'contact-status--sent' : ''}`}>
                {activeAlert ? c.status : 'Standby'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Nearby Volunteers within 1 km */}
      <div className="card">
        <div className="card-header-row">
          <span className="field-label" style={{ marginBottom: 0 }}>
            <Users size={14} color="#10B981" /> Nearby Verified Volunteers (&lt; 1 km • Demo)
          </span>
          <span className="mini-tag">3 Active</span>
        </div>

        <div className="contact-list">
          {NEARBY_VOLUNTEERS.map((v) => (
            <div className="contact-row" key={v.name}>
              <div>
                <div className="contact-name">{v.name}</div>
                <div className="contact-sub">
                  {v.badge} • {v.distance}
                </div>
              </div>
              <span className="volunteer-status">
                {activeAlert ? `${v.status} (${v.eta})` : v.distance}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
