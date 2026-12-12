import React, { useEffect, useState } from 'react';
import { Bus, LocateFixed, Lock, Mic, ShieldAlert, ShieldCheck, User } from 'lucide-react';
import { BENGALURU_LOCATIONS } from '../data/bengaluruData';

const QUICK_TRANSIT_CHIPS = ['Bus 500K', 'Auto KA-01-1234', 'Metro Purple Line', 'Walking Alone'];

export default function HomeSOS({
  onTriggerSOS,
  selectedLocation,
  onSelectLocation,
  isTriggering,
  userName,
  onChangeUserName,
}) {
  const [transitInfo, setTransitInfo] = useState('Bus 500K');
const [geoMode, setGeoMode] = useState('preset');

const [gpsStatus, setGpsStatus] = useState('idle');
const [gpsError, setGpsError] = useState('');

useEffect(() => {
  if (geoMode !== 'gps') return;

  if (!navigator.geolocation) {
    setGpsStatus('error');
    setGpsError('GPS is not supported by this browser.');
    return;
  }

  setGpsStatus('loading');
  setGpsError('');

  const watchId = navigator.geolocation.watchPosition(
    (position) => {
      const location = {
        name: 'Current GPS Location',
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };

      onSelectLocation(location);
      setGpsStatus('success');
      setGpsError('');
    },
    (error) => {
      setGpsStatus('error');

      if (error.code === 1) {
        setGpsError('Location permission denied. Please allow location access.');
      } else if (error.code === 2) {
        setGpsError('Your current location is unavailable.');
      } else {
        setGpsError('GPS request timed out. Please try again.');
      }
    },
    {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 15000,
    }
  );

  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
}, [geoMode, onSelectLocation]);

  const handleSOSClick = () => {
    if (isTriggering) return;
    // Zero sound, zero vibration — immediate silent trigger
    onTriggerSOS({
      location: selectedLocation,
      transitInfo: transitInfo.trim(),
      useLiveGPS: geoMode === 'gps',
    });
  };

  return (
    <div className="page-stack">
      <div className="status-pill-card">
        <div className="status-pill-left">
          <span className="status-dot status-dot--emerald" />
          <div>
            <div className="status-pill-title">Silent Guard Armed</div>
            <div className="status-pill-sub">Zero sound • Zero vibration • Instant disguise</div>
          </div>
        </div>
        <ShieldCheck size={20} color="#10B981" />
      </div>

      
{/* Location & Transit Quick Context */}
<div className="card">
  <div className="card-header-row">
    <label className="field-label" htmlFor="sos-location-select">
      <LocateFixed size={14} /> Current Zone
    </label>

    <button
      type="button"
      className={`mini-toggle ${geoMode === 'gps' ? 'mini-toggle--active' : ''}`}
      onClick={() => setGeoMode(geoMode === 'gps' ? 'preset' : 'gps')}
    >
      {geoMode === 'gps' ? 'Live GPS ON' : 'Use Live GPS'}
    </button>
  </div>

  {geoMode === 'gps' ? (
    <div>
      <div className="input-control">
        {gpsStatus === 'loading' && 'Detecting your location...'}
        {gpsStatus === 'success' && 'GPS location detected'}
        {gpsStatus === 'error' && 'GPS location unavailable'}
      </div>

      {gpsStatus === 'success' && (
        <p className="safe-route-sub">
          Latitude: {selectedLocation.lat.toFixed(6)}
          <br />
          Longitude: {selectedLocation.lng.toFixed(6)}
        </p>
      )}

      {gpsError && (
        <p style={{ color: '#E11D48', fontSize: 12 }}>
          {gpsError}
        </p>
      )}

      <p className="safe-route-sub">
        Keep location permission enabled for live updates.
      </p>
    </div>
  ) : (
    <select
      id="sos-location-select"
      className="input-control"
      value={selectedLocation.name}
      onChange={(e) => {
        const found = BENGALURU_LOCATIONS.find(
          (l) => l.name === e.target.value
        );
        if (found) onSelectLocation(found);
      }}
    >
      {BENGALURU_LOCATIONS.map((loc) => (
        <option key={loc.name} value={loc.name}>
          {loc.name}, Bengaluru ({loc.lat.toFixed(4)}, {loc.lng.toFixed(4)})
        </option>
      ))}
    </select>
  )}

  <div className="field-spacer" />

  <label className="field-label" htmlFor="sos-username-input">
    <User size={14} /> Your Name (Shown to Guardian)
  </label>
  <input
    id="sos-username-input"
    type="text"
    className="input-control input-control--sm"
    placeholder="Sahana"
    value={userName}
    onChange={(e) => onChangeUserName?.(e.target.value)}
  />

  <div className="field-spacer" />

  <label className="field-label" htmlFor="transit-input">
    <Bus size={14} /> Transit / Vehicle Info (Optional)
  </label>

  <input
    id="transit-input"
    type="text"
    className="input-control"
    placeholder="e.g., Bus 500K or Auto KA-01-1234"
    value={transitInfo}
    onChange={(e) => setTransitInfo(e.target.value)}
  />

  <div className="chip-row">
    {QUICK_TRANSIT_CHIPS.map((chip) => (
      <button
        key={chip}
        type="button"
        className={`chip ${transitInfo === chip ? 'chip--active' : ''}`}
        onClick={() => setTransitInfo(chip)}
      >
        {chip}
      </button>
    ))}
  </div>
</div>

      {/* Central Silent SOS Button */}
      <div className="sos-stage">
        <div className="sos-outer-ring">
          <div className="sos-mid-ring">
            <button
              type="button"
              className="sos-main-btn"
              onClick={handleSOSClick}
              disabled={isTriggering}
              aria-label="Trigger Silent SOS"
            >
              <ShieldAlert size={36} strokeWidth={2.2} />
              <span className="sos-btn-title">SILENT SOS</span>
              <span className="sos-btn-sub">Can&apos;t Shout? Just Tap.</span>
            </button>
          </div>
        </div>
        <p className="sos-caption">
          Single tap silently alerts Amma, contacts &amp; 112, starts 2-min audio capture, and hides app as a{' '}
          <strong>Calculator</strong>.
        </p>
      </div>

      {/* Trust Features Strip */}
      <div className="mini-feature-grid">
        <div className="mini-feature-card">
          <Lock size={16} color="#0F172A" />
          <div>
            <div className="mini-feature-title">Instant Disguise</div>
            <div className="mini-feature-sub">Type 112= to unlock</div>
          </div>
        </div>
        <div className="mini-feature-card">
          <Mic size={16} color="#E11D48" />
          <div>
            <div className="mini-feature-title">2-Min Silent Mic</div>
            <div className="mini-feature-sub">Auto evidence stream</div>
          </div>
        </div>
      </div>
    </div>
  );
}
