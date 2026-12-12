import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CheckCircle2, LocateFixed, MapPin, MapPinned, Send } from 'lucide-react';
import { api } from '../api';
import { BENGALURU_LOCATIONS } from '../data/bengaluruData';

const TIME_CHIPS = ['8:30 PM', '9:15 PM', '9:45 PM', '10:30 PM'];

export default function ReportForm({ onReportCreated, onGoToMap }) {
  const [selectedLoc, setSelectedLoc] = useState(BENGALURU_LOCATIONS[1]); // Silk Board Junction default
  const [customCoords, setCustomCoords] = useState(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [transitInfo, setTransitInfo] = useState('');
  const [incidentTime, setIncidentTime] = useState('9:45 PM');
  const [severity, setSeverity] = useState(''); // '' => backend auto-infers
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [gpsStatus, setGpsStatus] = useState('');
  const [locationQuery, setLocationQuery] = useState(selectedLoc.name);
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [searchingLocations, setSearchingLocations] = useState(false);

  const pickerBoxRef = useRef(null);
  const pickerMapRef = useRef(null);
  const pickerPinRef = useRef(null);

  useEffect(() => {
    if (!showMapPicker || !pickerBoxRef.current) return;

    const initialLat = customCoords ? customCoords.lat : selectedLoc.lat;
    const initialLng = customCoords ? customCoords.lng : selectedLoc.lng;

    const map = L.map(pickerBoxRef.current, {
      center: [initialLat, initialLng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const pin = L.circleMarker([initialLat, initialLng], {
      radius: 9,
      fillColor: '#E11D48',
      color: '#FFFFFF',
      weight: 3,
      fillOpacity: 1,
    }).addTo(map);

    map.on('click', (ev) => {
      const lat = Number(ev.latlng.lat.toFixed(5));
      const lng = Number(ev.latlng.lng.toFixed(5));
      pin.setLatLng([lat, lng]);
      setCustomCoords({ lat, lng });
      if (!locationQuery.trim()) {
        const label = `Pinned location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        setSelectedLoc({ name: label, lat, lng });
        setLocationQuery(label);
      }
      setGpsStatus(`Map pin set (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
    });

    pickerMapRef.current = map;
    pickerPinRef.current = pin;
    setTimeout(() => map.invalidateSize(), 120);

    return () => {
      map.remove();
      pickerMapRef.current = null;
      pickerPinRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMapPicker]);

  useEffect(() => {
  if (locationQuery.trim().length < 3) {
    setLocationSuggestions([]);
    return;
  }

  const controller = new AbortController();

  const timer = setTimeout(async () => {
    try {
      setSearchingLocations(true);

      const url = new URL(
        'https://nominatim.openstreetmap.org/search'
      );

      url.search = new URLSearchParams({
        q: locationQuery,
        format: 'jsonv2',
        countrycodes: 'in',
        limit: '5',
        addressdetails: '1',
      });

      const response = await fetch(url, {
        signal: controller.signal,
      });

      if (!response.ok) throw new Error('Location search failed');

      const results = await response.json();

      setLocationSuggestions(
        results.map((item) => ({
          name: item.display_name,
          lat: Number(item.lat),
          lng: Number(item.lon),
        }))
      );
    } catch (error) {
      if (error.name !== 'AbortError') {
        setLocationSuggestions([]);
      }
    } finally {
      setSearchingLocations(false);
    }
  }, 700);

  return () => {
    clearTimeout(timer);
    controller.abort();
  };
  }, [locationQuery]);

  useEffect(() => {
    if (pickerMapRef.current && pickerPinRef.current && !customCoords) {
      pickerPinRef.current.setLatLng([selectedLoc.lat, selectedLoc.lng]);
      pickerMapRef.current.setView([selectedLoc.lat, selectedLoc.lng], 14);
    }
  }, [selectedLoc, customCoords]);

  const handleAutoDetect = () => {
  if (!navigator.geolocation) {
    setGpsStatus('GPS is not supported by this browser.');
    return;
  }

  setGpsStatus('Requesting your current location...');

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const coords = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      };

      setCustomCoords(coords);

      let locationName = `Current location (${coords.lat}, ${coords.lng})`;

      try {
        const url = new URL(
          'https://nominatim.openstreetmap.org/reverse'
        );

        url.search = new URLSearchParams({
          lat: coords.lat,
          lon: coords.lng,
          format: 'jsonv2',
        });

        const response = await fetch(url);
        if (response.ok) {
          const result = await response.json();
          locationName = result.display_name || locationName;
        }
      } catch {
        // Keep the coordinate-based location name.
      }

      setSelectedLoc({
        name: locationName,
        ...coords,
      });

      setLocationQuery(locationName);
      setLocationSuggestions([]);

      if (pickerMapRef.current && pickerPinRef.current) {
        pickerPinRef.current.setLatLng([
          coords.lat,
          coords.lng,
        ]);

        pickerMapRef.current.setView([
          coords.lat,
          coords.lng,
        ], 15);
      }

      setGpsStatus('Current location detected successfully.');
    },
    (error) => {
      const messages = {
        1: 'Location permission denied. Allow location access in your browser.',
        2: 'Your current location is unavailable. Check GPS or network.',
        3: 'Location request timed out. Please try again.',
      };

      setGpsStatus(
        messages[error.code] || 'Could not detect your location.'
      );
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    }
  );
};

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!description.trim()) {
      setErrorMsg('Please enter a brief description of the incident.');
      return;
    }

    setSubmitting(true);
    try {
      const latitude = customCoords ? customCoords.lat : selectedLoc.lat;
      const longitude = customCoords ? customCoords.lng : selectedLoc.lng;
      const payload = {
        latitude,
        longitude,
        location_name: locationQuery.trim() || selectedLoc.name,
        transit_info: transitInfo.trim(),
        incident_time: incidentTime.trim() || '9:45 PM',
        description: description.trim(),
      };
      if (severity) {
        payload.severity = severity;
      }

      const created = await api.createReport(payload);
      setSubmittedReport(created);
      setDescription('');
      setTransitInfo('');
      onReportCreated?.(created);
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit report. Check Django server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="section-intro">
        <h2 className="page-title">Anonymous Safety Report</h2>
        <p className="page-subtitle">
          No login required. Your report updates the Safe Route Map and Gemini AI risk warnings in seconds.
        </p>
      </div>

      {submittedReport && (
        <div className="success-banner">
          <CheckCircle2 size={20} color="#10B981" />
          <div className="success-banner-body">
            <div className="success-banner-title">Report added to Safe Map!</div>
            <div className="success-banner-sub">
              Logged at <strong>{submittedReport.location_name}</strong> ({submittedReport.severity.toUpperCase()} risk).
            </div>
            <button type="button" className="btn-inline-link" onClick={onGoToMap}>
              View pin on Safe Route Map →
            </button>
          </div>
        </div>
      )}

      <form className="card form-stack" onSubmit={handleSubmit}>
        <div>
          <div className="card-header-row">
            <label className="field-label" htmlFor="report-location">
              <MapPin size={14} /> Location / Junction
            </label>
            <div style={{ display: 'flex', gap: 5 }}>
              <button
                type="button"
                className={`mini-toggle ${showMapPicker ? 'mini-toggle--active' : ''}`}
                onClick={() => setShowMapPicker(!showMapPicker)}
              >
                <MapPinned size={12} /> {showMapPicker ? 'Hide Map' : 'Pick on Map'}
              </button>
              <button type="button" className="mini-toggle" onClick={handleAutoDetect}>
                <LocateFixed size={12} /> Auto-Detect
              </button>
            </div>
          </div>

          <input
            id="report-location"
            type="text"
            className="input-control"
            placeholder="Search any location in India..."
            value={locationQuery}
            autoComplete="off"
            onChange={(e) => {
              setLocationQuery(e.target.value);
              setCustomCoords(null);
            }}
          />

          {searchingLocations && (
            <div className="helper-note">Searching locations...</div>
          )}

          {locationSuggestions.length > 0 && (
            <div className="location-suggestions">
              {locationSuggestions.map((loc, index) => (
                <button
                  type="button"
                  key={`${loc.lat}-${loc.lng}-${index}`}
                  className="location-suggestion"
                  onClick={() => {
                    setSelectedLoc(loc);
                    setLocationQuery(loc.name);
                    setCustomCoords(null);
                    setLocationSuggestions([]);

                    if (pickerMapRef.current) {
                      pickerMapRef.current.setView(
                        [loc.lat, loc.lng],
                        15
                      );
                      pickerPinRef.current?.setLatLng([loc.lat, loc.lng]);
                    }
                  }}
                >
                  <MapPin size={14} />
                  {loc.name}
                </button>
              ))}
            </div>
          )}

          {showMapPicker && (
            <div style={{ marginTop: 8 }}>
              <div ref={pickerBoxRef} className="report-picker-map" />
              <div className="helper-note" style={{ color: '#475569' }}>
                Tap anywhere on the map to place the exact incident pin.
              </div>
            </div>
          )}

          {gpsStatus && <div className="helper-note">{gpsStatus}</div>}
        </div>

        <div>
          <label className="field-label" htmlFor="report-transit">
            Transit / Vehicle Info
          </label>
          <input
            id="report-transit"
            type="text"
            className="input-control"
            placeholder="e.g., Bus 500K or Auto KA-01-1234"
            value={transitInfo}
            onChange={(e) => setTransitInfo(e.target.value)}
          />
        </div>

        <div>
          <label className="field-label" htmlFor="report-time">
            Time of Incident
          </label>
          <input
            id="report-time"
            type="text"
            className="input-control"
            placeholder="e.g., 9:45 PM"
            value={incidentTime}
            onChange={(e) => setIncidentTime(e.target.value)}
          />
          <div className="chip-row">
            {TIME_CHIPS.map((t) => (
              <button
                key={t}
                type="button"
                className={`chip ${incidentTime === t ? 'chip--active' : ''}`}
                onClick={() => setIncidentTime(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label">Severity</label>
          <div className="chip-row" style={{ marginTop: 0 }}>
            {[
              { value: '', label: 'Auto-Detect' },
              { value: 'high', label: 'High Risk' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                className={`chip ${severity === opt.value ? 'chip--active' : ''}`}
                onClick={() => setSeverity(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="report-desc">
            Brief Description
          </label>
          <textarea
            id="report-desc"
            rows={3}
            className="input-control"
            placeholder="e.g., Man in blue shirt harassing near back door"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {errorMsg && <div className="error-text">{errorMsg}</div>}

        <button type="submit" className="btn-primary-navy" disabled={submitting}>
          <Send size={16} />
          {submitting ? 'Submitting Anonymously...' : 'Submit Anonymous Report'}
        </button>
      </form>
    </div>
  );
}
