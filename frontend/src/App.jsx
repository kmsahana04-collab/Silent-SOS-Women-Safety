import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FilePlus2,
  LogOut,
  Map as MapIcon,
  PhoneCall,
  Shield,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import {
  api,
  clearGuardianToken,
  getUserToken,
  isNativePlatform,
} from './api';
import AuthScreen from './components/AuthScreen';
import { BENGALURU_LOCATIONS } from './data/bengaluruData';
import CalculatorDisguise from './components/CalculatorDisguise';
import FakeCall from './components/FakeCall';
import GuardianDashboard from './components/GuardianDashboard';
import HomeSOS from './components/HomeSOS';
import ReportForm from './components/ReportForm';
import SafeRouteMap from './components/SafeRouteMap';

const TABS = [
  { id: 'sos', label: 'Home / SOS', icon: ShieldAlert },
  { id: 'map', label: 'Safe Map', icon: MapIcon },
  { id: 'call', label: 'Fake Call', icon: PhoneCall },
  { id: 'report', label: 'Report', icon: FilePlus2 },
];

export default function App() {
  const [accessMode, setAccessMode] = useState(() => {
    return localStorage.getItem('silent_sos_role') || 'choice';
  });
  const [guardianCode, setGuardianCode] = useState('');
  const [guardianPaired, setGuardianPaired] = useState(
    () => localStorage.getItem('silent_sos_guardian_paired') === 'true'
  );
  const [pairingMessage, setPairingMessage] = useState('');
  const [pairingLoading, setPairingLoading] = useState(false);
  const [invitationCode, setInvitationCode] = useState('');
  const [invitationError, setInvitationError] = useState('');
  const [invitationLoading, setInvitationLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('sos');
  const [phoneFrame, setPhoneFrame] = useState(true);
  const [isDisguised, setIsDisguised] = useState(false);

  const [selectedLocation, setSelectedLocation] = useState(BENGALURU_LOCATIONS[0]);
  const [userName, setUserName] = useState(() => localStorage.getItem('silent_sos_user_name') || 'Sahana');
  const [isTriggering, setIsTriggering] = useState(false);

  const [reports, setReports] = useState([]);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recTimerRef = useRef(null);

  const isNative = isNativePlatform();

  const ensureUserDeviceToken = useCallback(async () => {
    if (!getUserToken()) {
      await api.createDeviceAccount();
    }
  }, []);

  const fetchReports = useCallback(async () => {
    try {
      const data = await api.getReports();
      setReports(data);
    } catch {
      // Backend might still be starting
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    if (accessMode === 'user' && !getUserToken()) {
      ensureUserDeviceToken().catch(() => {});
    }
  }, [accessMode, ensureUserDeviceToken]);

  const stopRecordingResources = useCallback(() => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopRecordingResources();
  }, [stopRecordingResources]);

  const startSilentTwoMinuteRecording = useCallback(
    async (alertId) => {
      stopRecordingResources();
      setRecordingSeconds(1);

      let usingRealMic = false;
      const chunks = [];
      let uploadedFirstChunk = false;

      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          mediaStreamRef.current = stream;
          const recorder = new MediaRecorder(stream);
          recorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) {
              chunks.push(e.data);
              if (alertId && !uploadedFirstChunk && chunks.length >= 4) {
                uploadedFirstChunk = true;
                const partialBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
                setRecordedAudioUrl(URL.createObjectURL(partialBlob));
                api
                  .uploadSOSAudio(alertId, partialBlob, 'Recording Live Mic (2:00 buffer)')
                  .catch(() => {});
              }
            }
          };
          recorder.onstop = () => {
            if (chunks.length > 0) {
              const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
              const url = URL.createObjectURL(blob);
              setRecordedAudioUrl(url);
              if (alertId) {
                api
                  .uploadSOSAudio(alertId, blob, '2:00 Silent Evidence Saved')
                  .catch(() => {});
              }
            }
          };
          recorder.start(2000);
          mediaRecorderRef.current = recorder;
          usingRealMic = true;
        } catch {
          usingRealMic = false;
        }
      }

      if (alertId) {
        api
          .updateSOSAlert(alertId, {
            audio_status: usingRealMic
              ? 'Recording Live Mic (2:00 buffer)'
              : 'Simulated Silent Mic (2:00 buffer)',
          })
          .catch(() => {});
      }

      let elapsed = 1;
      recTimerRef.current = setInterval(() => {
        elapsed += 1;
        setRecordingSeconds(elapsed);
        if (elapsed >= 120) {
          stopRecordingResources();
          if (alertId) {
            api
              .updateSOSAlert(alertId, {
                audio_status: '2:00 Silent Evidence Saved',
              })
              .catch(() => {});
          }
        }
      }, 1000);
    },
    [stopRecordingResources]
  );

  const getSilentCoordinates = (fallbackLoc, useLiveGPS) => {
    return new Promise((resolve) => {
      if (!useLiveGPS || !navigator.geolocation) {
        resolve({
          lat: fallbackLoc.lat,
          lng: fallbackLoc.lng,
          locationName: fallbackLoc.name,
        });
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            locationName: 'Live GPS Location',
          });
        },
        () => {
          resolve({
            lat: fallbackLoc.lat,
            lng: fallbackLoc.lng,
            locationName: `${fallbackLoc.name} (GPS fallback)`,
          });
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 10000,
        }
      );
    });
  };

  const handleTriggerSOS = async ({ location, transitInfo, useLiveGPS }) => {
    // 1. ZERO sound, ZERO vibration — switch IMMEDIATELY to Calculator disguise
    setIsDisguised(true);
    setIsTriggering(true);

    try {
      await ensureUserDeviceToken();
      const coords = await getSilentCoordinates(location, useLiveGPS);

      const created = await api.createSOSAlert({
        user_name: userName.trim() || 'Sahana',
        latitude: coords.lat,
        longitude: coords.lng,
        location_name: coords.locationName,
        transit_info: transitInfo,
        audio_status: 'Recording (2:00 silent buffer)',
        is_active: true,
      });

      startSilentTwoMinuteRecording(created?.id);
    } catch {
      startSilentTwoMinuteRecording(null);
    } finally {
      setIsTriggering(false);
    }
  };

  const handleCreateGuardianInvitation = async () => {
    setInvitationError('');
    setInvitationLoading(true);

    try {
      await ensureUserDeviceToken();
      const result = await api.createGuardianInvitation();
      setInvitationCode(result.invitation_code);
    } catch {
      setInvitationError('Could not generate a pairing code. Please try again.');
    } finally {
      setInvitationLoading(false);
    }
  };

  const handleJoinGuardian = async (e) => {
    e.preventDefault();
    setPairingMessage('');
    setPairingLoading(true);

    try {
      const result = await api.joinAsGuardian(guardianCode.trim());
      setPairingMessage(result.message || 'Guardian connected successfully!');
      setGuardianCode('');
      localStorage.setItem('silent_sos_guardian_paired', 'true');
      setGuardianPaired(true);
    } catch {
      setPairingMessage('Invalid or expired code. Please try again.');
    } finally {
      setPairingLoading(false);
    }
  };

  const switchToUser = async () => {
    try {
      await ensureUserDeviceToken();
    } catch {
      // handled gracefully
    }
    localStorage.setItem('silent_sos_role', 'user');
    setAccessMode('user');
  };

  const handleSwitchAccount = () => {
    clearGuardianToken();
    localStorage.removeItem('silent_sos_role');
    localStorage.removeItem('silent_sos_guardian_paired');
    setGuardianPaired(false);
    setAccessMode('choice');
  };

  const renderUserPhoneContent = () => {
    if (isDisguised) {
      return <CalculatorDisguise onUnlock={() => setIsDisguised(false)} />;
    }

    return (
      <div className="mobile-app-shell">
        <header className="app-header">
          <div className="brand-wrap">
            <div className="brand-badge">
              <Shield size={16} color="#FFFFFF" />
            </div>
            <div>
              <div className="brand-title">Silent SOS</div>
              <div className="brand-tagline">Can&apos;t Shout? Just Tap.</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="role-switch-pill"
              onClick={handleCreateGuardianInvitation}
              disabled={invitationLoading}
            >
              {invitationLoading ? 'Generating...' : 'Connect Guardian'}
            </button>
            {isNative && (
              <button
                type="button"
                className="role-switch-pill"
                onClick={handleSwitchAccount}
                title="Switch account"
                aria-label="Switch account"
              >
                <LogOut size={13} />
              </button>
            )}
          </div>
        </header>

        <main className="app-content">
          {invitationCode && (
            <div className="guardian-invitation-code">
              <div>
                <strong>Share this code with Amma</strong>
                <div className="guardian-code-value">{invitationCode}</div>
                <small>Valid for 15 minutes</small>
              </div>
              <button
                type="button"
                className="chip"
                onClick={() => setInvitationCode('')}
              >
                Dismiss
              </button>
            </div>
          )}

          {invitationError && (
            <p className="auth-error" style={{ marginBottom: 10 }}>
              {invitationError}
            </p>
          )}

          {activeTab === 'sos' && (
            <HomeSOS
              onTriggerSOS={handleTriggerSOS}
              selectedLocation={selectedLocation}
              onSelectLocation={setSelectedLocation}
              isTriggering={isTriggering}
              userName={userName}
              onChangeUserName={(val) => {
                setUserName(val);
                localStorage.setItem('silent_sos_user_name', val);
              }}
            />
          )}
          {activeTab === 'map' && <SafeRouteMap reports={reports} />}
          {activeTab === 'call' && <FakeCall />}
          {activeTab === 'report' && (
            <ReportForm
              onReportCreated={() => fetchReports()}
              onGoToMap={() => setActiveTab('map')}
            />
          )}
        </main>

        <nav className="bottom-nav" aria-label="Primary Navigation">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`bottom-nav-btn ${isActive ? 'bottom-nav-btn--active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={19} strokeWidth={isActive ? 2.4 : 1.9} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    );
  };

  if (accessMode === 'choice') {
    return (
      <AuthScreen
        onUserContinue={async () => {
          try {
            await ensureUserDeviceToken();
            localStorage.setItem('silent_sos_role', 'user');
            setAccessMode('user');
          } catch {
            alert('Could not start User mode. Please check that the Django server is running.');
          }
        }}
        onAuthenticated={async () => {
          localStorage.setItem('silent_sos_role', 'guardian');
          try {
            const dash = await api.getGuardianDashboard();
            const alreadyLinked = Array.isArray(dash?.linked_users) && dash.linked_users.length > 0;
            localStorage.setItem('silent_sos_guardian_paired', alreadyLinked ? 'true' : 'false');
            setGuardianPaired(alreadyLinked);
          } catch {
            // fallback to pairing flow
          }
          setAccessMode('guardian');
        }}
      />
    );
  }

  if (accessMode === 'guardian' && !guardianPaired) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-logo">
            <Shield size={28} color="white" />
          </div>

          <h1>Connect to User</h1>
          <p className="auth-tagline">
            Enter the pairing code shared from Sahana&apos;s phone.
          </p>

          <form onSubmit={handleJoinGuardian} className="auth-form">
            <input
              type="text"
              value={guardianCode}
              onChange={(e) => setGuardianCode(e.target.value)}
              placeholder="Enter 15-minute pairing code"
              required
            />

            <button type="submit" disabled={pairingLoading}>
              {pairingLoading ? 'Connecting...' : 'Pair Guardian Account'}
            </button>
          </form>

          {pairingMessage && <p className="auth-footer">{pairingMessage}</p>}

          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 18 }}>
            <button type="button" className="role-switch-pill" onClick={switchToUser}>
              Back to User View
            </button>
            <button type="button" className="role-switch-pill" onClick={handleSwitchAccount}>
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isNative) {
    return (
      <div className="native-app-root">
        {accessMode === 'guardian' ? (
          <div className="native-guardian-wrap">
            <div className="native-guardian-topbar">
              <strong>Guardian Live Monitor</strong>
              <button type="button" className="role-switch-pill" onClick={handleSwitchAccount}>
                <LogOut size={13} /> Switch
              </button>
            </div>
            <GuardianDashboard
              recordedAudioUrl={recordedAudioUrl}
              recordingSeconds={recordingSeconds}
              onPairAnother={() => {
                localStorage.setItem('silent_sos_guardian_paired', 'false');
                setGuardianPaired(false);
              }}
            />
          </div>
        ) : (
          <div className="native-phone-screen">{renderUserPhoneContent()}</div>
        )}
      </div>
    );
  }

  return (
    <div className="workspace-bg">
      <div className="demo-toolbar">
        <div className="demo-toolbar-brand">
          <span className="demo-dot" />
          <strong>Silent SOS</strong>
          <span className="demo-muted">Hackathon Prototype</span>
        </div>

        <div className="demo-toolbar-controls">
          <button
            type="button"
            className={`demo-pill ${accessMode === 'user' ? 'demo-pill--active' : ''}`}
            onClick={switchToUser}
          >
            <Smartphone size={14} /> User View (Sahana)
          </button>

          {accessMode !== 'guardian' && (
            <button
              type="button"
              className={`demo-pill ${phoneFrame ? 'demo-pill--subtle-on' : ''}`}
              onClick={() => setPhoneFrame(!phoneFrame)}
            >
              Frame: {phoneFrame ? 'ON' : 'OFF'}
            </button>
          )}

          <button
            type="button"
            className="demo-pill"
            onClick={handleSwitchAccount}
            title="Switch account"
          >
            <LogOut size={14} /> Switch
          </button>
        </div>
      </div>

      {isDisguised && (
        <div className="demo-disguise-hint">
          Calculator Disguise Active — Type <code>112=</code> inside the calculator to return to Silent SOS.
        </div>
      )}

      {accessMode === 'guardian' ? (
        <div className="guardian-split-panel" style={{ width: '100%', maxWidth: 560, height: 'auto', maxHeight: 'none' }}>
          <GuardianDashboard
            recordedAudioUrl={recordedAudioUrl}
            recordingSeconds={recordingSeconds}
            onPairAnother={() => {
              localStorage.setItem('silent_sos_guardian_paired', 'false');
              setGuardianPaired(false);
            }}
          />
        </div>
      ) : (
        <div className="stage-layout">
          <div className={phoneFrame ? 'phone-bezel' : 'phone-flat'}>
            {phoneFrame && <div className="phone-notch" aria-hidden="true" />}
            <div className="phone-screen">{renderUserPhoneContent()}</div>
          </div>
        </div>
      )}
    </div>
  );
}
