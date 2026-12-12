
import React, { useState } from 'react';
import { Shield, LogIn, UserPlus, Users, ArrowLeft, Settings } from 'lucide-react';
import { api, getApiBase, isNativePlatform, setApiBase, setAuthToken } from '../api';

export default function AuthScreen({ onAuthenticated, onUserContinue }) {
  const [screen, setScreen] = useState('choice');
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showServerCfg, setShowServerCfg] = useState(false);
  const [serverUrl, setServerUrl] = useState(() => getApiBase());
  const [serverSaved, setServerSaved] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let result;

      if (mode === 'register') {
        result = await api.register({ username, email, password });
        if (result.token) setAuthToken(result.token);
      } else {
        result = await api.login({ username, password });
      }

      onAuthenticated(result.username);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-logo">
          <Shield size={28} color="white" />
        </div>

        <h1>Silent SOS</h1>
        <p className="auth-tagline">Can't Shout? Just Tap.</p>

        {screen === 'choice' ? (
          <>
            <button
              type="button"
              className="auth-choice-user"
              onClick={onUserContinue}
            >
              <Shield size={18} />
              Continue as User
            </button>

            <button
              type="button"
              className="auth-choice-guardian"
              onClick={() => setScreen('guardian')}
            >
              <Users size={18} />
              Guardian Login
            </button>

            <p className="auth-footer">
              User access without login · Guardian access secured
            </p>

            {(isNativePlatform() || showServerCfg) && (
              <div style={{ marginTop: 14, textAlign: 'left' }}>
                <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>
                  Django Backend API URL
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="url"
                    className="input-control input-control--sm"
                    value={serverUrl}
                    onChange={(e) => {
                      setServerUrl(e.target.value);
                      setServerSaved('');
                    }}
                    placeholder="http://10.0.2.2:8000/api"
                  />
                  <button
                    type="button"
                    className="mini-toggle mini-toggle--active"
                    onClick={() => {
                      setApiBase(serverUrl);
                      setServerSaved('Saved');
                    }}
                  >
                    Save
                  </button>
                </div>
                <small style={{ fontSize: 10.5, color: '#64748B', display: 'block', marginTop: 4 }}>
                  Emulator: <code>http://10.0.2.2:8000/api</code> • Real phone: PC LAN IP{' '}
                  {serverSaved && <strong style={{ color: '#059669' }}>({serverSaved})</strong>}
                </small>
              </div>
            )}

            {!isNativePlatform() && !showServerCfg && (
              <button
                type="button"
                className="auth-back"
                style={{ marginTop: 12, marginBottom: 0, justifyContent: 'center', width: '100%' }}
                onClick={() => setShowServerCfg(true)}
              >
                <Settings size={13} /> Server URL Settings
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              className="auth-back"
              onClick={() => {
                setScreen('choice');
                setError('');
              }}
            >
              <ArrowLeft size={16} /> Back
            </button>

            <h2>Guardian Account</h2>

            <div className="auth-tabs">
              <button
                type="button"
                className={mode === 'login' ? 'auth-tab active' : 'auth-tab'}
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >
                <LogIn size={16} /> Login
              </button>

              <button
                type="button"
                className={mode === 'register' ? 'auth-tab active' : 'auth-tab'}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >
                <UserPlus size={16} /> Register
              </button>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              <label>Guardian Username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                required
              />

              {mode === 'register' && (
                <>
                  <label>Email (optional)</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter email"
                  />
                </>
              )}

              <label>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                minLength={mode === 'register' ? 8 : undefined}
                required
              />

              {error && <p className="auth-error">{error}</p>}

              <button type="submit" disabled={loading}>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Guardian Login'
                    : 'Create Guardian Account'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
