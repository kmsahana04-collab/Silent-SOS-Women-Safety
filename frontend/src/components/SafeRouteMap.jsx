import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AlertTriangle, CheckCircle2, Clock, Navigation, RefreshCw, Sparkles } from 'lucide-react';
import { api } from '../api';
import { searchLocations, getRoadRoutes } from '../utils/locationServices';

const TIME_OPTIONS = ['8:00 PM', '9:00 PM', '10:00 PM', '11:00 PM'];

const QUICK_COMMUTES = [
  {
    label: 'College → PG (HSR)',
    start: { name: 'Koramangala (College), Bengaluru', lat: 12.9352, lng: 77.6245 },
    dest: { name: 'HSR Sector 2 (PG), Bengaluru', lat: 12.9121, lng: 77.6446 },
  },
  {
    label: 'MG Road → HSR',
    start: { name: 'MG Road Metro, Bengaluru', lat: 12.9756, lng: 77.6066 },
    dest: { name: 'HSR Sector 2 (PG), Bengaluru', lat: 12.9121, lng: 77.6446 },
  },
  {
    label: 'Majestic → Koramangala',
    start: { name: 'Majestic Bus Stand, Bengaluru', lat: 12.9767, lng: 77.5713 },
    dest: { name: 'Koramangala (College), Bengaluru', lat: 12.9352, lng: 77.6245 },
  },
];

const SEVERITY_COLORS = {
  high: '#E11D48',
  medium: '#F59E0B',
  low: '#3B82F6',
};


// Calculate the shortest distance from an incident to a road-route segment
function getDistanceToSegment(point, start, end) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const earthRadius = 6371000;

  const referenceLat = toRadians(point[0]);

  const project = ([lat, lng]) => ({
    x: earthRadius * toRadians(lng) * Math.cos(referenceLat),
    y: earthRadius * toRadians(lat),
  });

  const p = project(point);
  const a = project(start);
  const b = project(end);

  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const lengthSquared = dx * dx + dy * dy;

  let t = 0;

  if (lengthSquared > 0) {
    t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared;
    t = Math.max(0, Math.min(1, t));
  }

  const nearestX = a.x + t * dx;
  const nearestY = a.y + t * dy;

  return Math.hypot(p.x - nearestX, p.y - nearestY);
}

// Find the distance from an incident to the complete route
function getDistanceToRoute(report, route) {
  const point = [
    Number(report.latitude),
    Number(report.longitude),
  ];

  const coordinates = route.coords;

  if (
    !Number.isFinite(point[0]) ||
    !Number.isFinite(point[1]) ||
    !coordinates ||
    coordinates.length < 2
  ) {
    return Infinity;
  }

  let shortestDistance = Infinity;

  for (let i = 0; i < coordinates.length - 1; i++) {
    const distance = getDistanceToSegment(
      point,
      coordinates[i],
      coordinates[i + 1]
    );

    shortestDistance = Math.min(shortestDistance, distance);
  }

  return shortestDistance;
}
function getJourneyCountdown(expectedArrival, currentTime) {
  const remaining = new Date(expectedArrival).getTime() - currentTime;

  if (remaining <= 0) {
    return 'Arrival time reached';
  }

  const hours = Math.floor(remaining / (1000 * 60 * 60));
  const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((remaining % (1000 * 60)) / 1000);

  return `${hours}h ${minutes}m ${seconds}s remaining`;
}

export default function SafeRouteMap({ reports }) {
  const [start, setStart] = useState('College (Koramangala)');
  const [destination, setDestination] = useState('PG (HSR Sector 2)');
  const [startQuery, setStartQuery] = useState('');
  const [destinationQuery, setDestinationQuery] = useState('');

  const [selectedStart, setSelectedStart] = useState(null);
  const [selectedDestination, setSelectedDestination] = useState(null);

  const [startSuggestions, setStartSuggestions] = useState([]);
  const [destinationSuggestions, setDestinationSuggestions] = useState([]);

  const [searchingStart, setSearchingStart] = useState(false);
  const [searchingDestination, setSearchingDestination] = useState(false);
  const [routeOptions, setRouteOptions] = useState([]);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [travelTime, setTravelTime] = useState('9:00 PM');
  const [insights, setInsights] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);


  // Smart Journey Check-in
  const [journeys, setJourneys] = useState([]);
  const [journeyArrival, setJourneyArrival] = useState('');
  const [journeyLoading, setJourneyLoading] = useState(false);
  const [journeyMessage, setJourneyMessage] = useState('');

  const [currentTime, setCurrentTime] = useState(Date.now());
  const [arrivalPromptId, setArrivalPromptId] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Load saved journeys from Django
  const loadJourneys = async () => {
    try {
      const data = await api.getJourneys();
      setJourneys(Array.isArray(data) ? data : []);
    } catch (error) {
      setJourneyMessage('Could not load journeys.');
    }
  };

  useEffect(() => {
    loadJourneys();
  }, []);

  // Create a journey using selected map locations
  const handleStartJourney = async () => {
    if (!selectedStart || !selectedDestination) {
      setJourneyMessage('Please select both start and destination locations.');
      return;
    }

    if (!journeyArrival) {
      setJourneyMessage('Please select your expected arrival time.');
      return;
    }

    if (new Date(journeyArrival) <= new Date()) {
      setJourneyMessage('Expected arrival must be in the future.');
      return;
    }

    setJourneyLoading(true);
    setJourneyMessage('');

    try {
      await api.createJourney({
        user_name: 'Sahana',
        start_location: selectedStart.name,
        start_latitude: selectedStart.lat,
        start_longitude: selectedStart.lng,
        destination: selectedDestination.name,
        destination_latitude: selectedDestination.lat,
        destination_longitude: selectedDestination.lng,
        expected_arrival: new Date(journeyArrival).toISOString(),
      });

      setJourneyMessage('Journey started successfully!');
      setJourneyArrival('');
      await loadJourneys();
      } catch (error) {
  console.error('Journey creation error:', error);
  setJourneyMessage(
    error.message || 'Could not start journey. Please check the console.'
      );
    }
    finally {
      setJourneyLoading(false);
    }
  };

  // Update journey status
  const handleJourneyAction = async (id, action) => {
    try {
      await api.updateJourneyAction(id, action);
      setJourneyMessage(
        action === 'safe'
          ? 'Safe arrival confirmed!'
          : action === 'help'
          ? 'Help requested.'
          : 'Journey cancelled.'
      );
      await loadJourneys();
    } catch (error) {
      setJourneyMessage('Could not update journey status.');
    }
  };

useEffect(() => {
  const overdueJourney = journeys.find((journey) => {
    return (
      journey.status === 'active' &&
      new Date(journey.expected_arrival).getTime() <= currentTime
    );
  });

  if (overdueJourney) {
    setArrivalPromptId(overdueJourney.id);
  } else {
    setArrivalPromptId(null);
  }
}, [journeys, currentTime]);

const routeRiskResults = routeOptions
  .map((route) => {
    const nearbyReports = reports.filter((report) => {
      return getDistanceToRoute(report, route) <= 500;
    });
    const highRiskCount = nearbyReports.filter(
      (report) => report.severity?.toLowerCase() === 'high'
    ).length;
    const mediumRiskCount = nearbyReports.filter(
      (report) => report.severity?.toLowerCase() === 'medium'
    ).length;
    const lowRiskCount = nearbyReports.filter(
      (report) => report.severity?.toLowerCase() === 'low'
    ).length;

    return {
      ...route,
      nearbyIncidents: nearbyReports.length,
      highRiskCount,
      mediumRiskCount,
      lowRiskCount,
      riskScore: highRiskCount * 3 + mediumRiskCount * 2 + lowRiskCount,
    };
  })
  .sort((a, b) => a.riskScore - b.riskScore);


  const mapContainerRef = useRef(null);
  useEffect(() => {
  if (startQuery.trim().length < 3) {
    setStartSuggestions([]);
    setSearchingStart(false);
    return;
  }

  let cancelled = false;

  const timer = setTimeout(async () => {
    setSearchingStart(true);

    try {
      const results = await searchLocations(startQuery);

      if (!cancelled) {
        setStartSuggestions(results);
      }
    } catch (error) {
      if (!cancelled) {
        setStartSuggestions([]);
      }
    } finally {
      if (!cancelled) {
        setSearchingStart(false);
      }
    }
  }, 500);

  return () => {
    cancelled = true;
    clearTimeout(timer);
  };
}, [startQuery]);

useEffect(() => {
  if (destinationQuery.trim().length < 3) {
    setDestinationSuggestions([]);
    setSearchingDestination(false);
    return;
  }

  let cancelled = false;

  const timer = setTimeout(async () => {
    setSearchingDestination(true);

    try {
      const results = await searchLocations(destinationQuery);

      if (!cancelled) {
        setDestinationSuggestions(results);
      }
    } catch (error) {
      if (!cancelled) {
        setDestinationSuggestions([]);
      }
    } finally {
      if (!cancelled) {
        setSearchingDestination(false);
      }
    }
  }, 500);

  return () => {
    cancelled = true;
    clearTimeout(timer);
  };
}, [destinationQuery]);

useEffect(() => {
  if (!selectedStart || !selectedDestination) {
    setRouteOptions([]);
    setRouteError('');
    return;
  }

  if (
    selectedStart.lat === selectedDestination.lat &&
    selectedStart.lng === selectedDestination.lng
  ) {
    setRouteOptions([]);
    setRouteError('Start and destination cannot be the same.');
    return;
  }

  let cancelled = false;

  const calculateRoute = async () => {
    setLoadingRoute(true);
    setRouteError('');

    try {
      const routes = await getRoadRoutes(
        selectedStart,
        selectedDestination
      );

      if (!cancelled) {
        setRouteOptions(routes);
      }
    } catch (error) {
      if (!cancelled) {
        setRouteOptions([]);
        setRouteError(error.message || 'Unable to calculate route.');
      }
    } finally {
      if (!cancelled) {
        setLoadingRoute(false);
      }
    }
  };

  calculateRoute();

  return () => {
    cancelled = true;
  };
}, [selectedStart, selectedDestination]);

  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  
  const fetchAIInsights = async () => {
    setLoadingAI(true);
    try {
      const data = await api.getAIInsights({ start, destination, time: travelTime });
      setInsights(data);
    } catch {
      // keep previous or fallback
    } finally {
      setLoadingAI(false);
    }
  };

  useEffect(() => {
    fetchAIInsights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, destination, travelTime, reports.length]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [12.935, 77.624],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(mapContainerRef.current);

    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

// Update road routes (color-coded by incident risk) and report pins
useEffect(() => {
  const map = mapRef.current;
  const group = layerGroupRef.current;

  if (!map || !group) return;

  group.clearLayers();

  const allCoordinates = [];

  // Draw road routes sorted safest-first: safest = Emerald (#10B981), riskier = Crimson (#E11D48) / Amber
  routeRiskResults.forEach((route, index) => {
    const isSafest = index === 0 && (routeRiskResults.length > 1 || route.highRiskCount === 0);
    const isHighRisk = route.highRiskCount > 0 || (index > 0 && route.nearbyIncidents > 0);
    const color = isSafest ? '#10B981' : isHighRisk ? '#E11D48' : '#F59E0B';

    L.polyline(route.coords, {
      color,
      weight: isSafest ? 6 : 4,
      opacity: 0.92,
      dashArray: isHighRisk && !isSafest ? '8, 6' : undefined,
    })
      .bindPopup(
        `<strong>${isSafest ? 'Recommended Safe Route' : 'Higher-Risk Route'}</strong><br/>
         Distance: ${route.distanceKm} km • ${route.durationMinutes} mins<br/>
         Nearby incidents (500 m): ${route.nearbyIncidents} (${route.highRiskCount} high-risk)`
      )
      .addTo(group);

    allCoordinates.push(...route.coords);
  });

  // Start marker
  if (selectedStart) {
    const startPoint = [selectedStart.lat, selectedStart.lng];

    L.circleMarker(startPoint, {
      radius: 8,
      fillColor: '#0F172A',
      color: '#FFFFFF',
      weight: 2.5,
      fillOpacity: 1,
    })
      .bindPopup(`<strong>Start:</strong> ${selectedStart.name}`)
      .addTo(group);

    allCoordinates.push(startPoint);
  }

  // Destination marker
  if (selectedDestination) {
    const destinationPoint = [
      selectedDestination.lat,
      selectedDestination.lng,
    ];

    L.circleMarker(destinationPoint, {
      radius: 8,
      fillColor: '#10B981',
      color: '#FFFFFF',
      weight: 2.5,
      fillOpacity: 1,
    })
      .bindPopup(`<strong>Destination:</strong> ${selectedDestination.name}`)
      .addTo(group);

    allCoordinates.push(destinationPoint);
  }

  // Existing incident report markers
  reports.forEach((rep) => {
    if (!rep.latitude || !rep.longitude) return;

    const color = SEVERITY_COLORS[rep.severity] || '#F59E0B';

    const marker = L.circleMarker(
      [Number(rep.latitude), Number(rep.longitude)],
      {
        radius: rep.severity === 'high' ? 8 : 6.5,
        fillColor: color,
        color: '#FFFFFF',
        weight: 2,
        fillOpacity: 0.92,
      }
    ).addTo(group);

    marker.bindPopup(
      `<strong>${rep.location_name}</strong><br/>
       ${rep.severity} risk<br/>
       ${rep.description || ''}`
    );
  });

  if (allCoordinates.length > 0) {
    map.fitBounds(L.latLngBounds(allCoordinates), {
      padding: [26, 26],
    });
  }
}, [routeOptions, reports, selectedStart, selectedDestination]);

  return (
    <div className="page-stack">
      {/* Route Planner Inputs */}
      <div className="card">
        <div className="route-inputs-grid">
          {/* Start Location */}
          <div>
            <label className="field-label" htmlFor="route-start">
              <Navigation size={13} /> Start
            </label>

            <div style={{ position: 'relative' }}>
              <input
                id="route-start"
                className="input-control input-control--sm"
                placeholder="Type starting location..."
                value={startQuery}
                onChange={(e) => {
                  setStartQuery(e.target.value);
                  setStart(e.target.value);
                  setSelectedStart(null);
                  setRouteOptions([]);
                }}
              />

              {searchingStart && <small>Searching...</small>}

              {startSuggestions.length > 0 && (
                <div className="location-suggestions">
                  {startSuggestions.map((place, index) => (
                    <button
                      type="button"
                      key={`${place.lat}-${place.lng}-${index}`}
                      onClick={() => {
                        setSelectedStart(place);
                        setStart(place.name);
                        setStartQuery(place.name);
                        setStartSuggestions([]);
                      }}
                    >
                      {place.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Destination */}
          <div>
            <label className="field-label" htmlFor="route-dest">
              Destination
            </label>

            <div style={{ position: 'relative' }}>
              <input
                id="route-dest"
                className="input-control input-control--sm"
                placeholder="Type destination..."
                value={destinationQuery}
                onChange={(e) => {
                  setDestinationQuery(e.target.value);
                  setDestination(e.target.value);
                  setSelectedDestination(null);
                  setRouteOptions([]);
                }}
              />

              {searchingDestination && <small>Searching...</small>}

              {destinationSuggestions.length > 0 && (
                <div className="location-suggestions">
                  {destinationSuggestions.map((place, index) => (
                    <button
                      type="button"
                      key={`${place.lat}-${place.lng}-${index}`}
                      onClick={() => {
                        setSelectedDestination(place);
                        setDestination(place.name);
                        setDestinationQuery(place.name);
                        setDestinationSuggestions([]);
                      }}
                    >
                      {place.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>


        <div className="time-row">
          <span className="field-label" style={{ marginBottom: 0 }}>
            <Clock size={13} /> Travel Time:
          </span>
          <div className="chip-row" style={{ marginTop: 0 }}>
            {TIME_OPTIONS.map((t) => (
              <button
                key={t}
                type="button"
                className={`chip ${travelTime === t ? 'chip--active' : ''}`}
                onClick={() => setTravelTime(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="time-row" style={{ marginTop: 8 }}>
          <span className="field-label" style={{ marginBottom: 0 }}>
            Quick Routes:
          </span>
          <div className="chip-row" style={{ marginTop: 0 }}>
            {QUICK_COMMUTES.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="chip"
                onClick={() => {
                  setSelectedStart(preset.start);
                  setStart(preset.start.name);
                  setStartQuery(preset.start.name);
                  setStartSuggestions([]);
                  setSelectedDestination(preset.dest);
                  setDestination(preset.dest.name);
                  setDestinationQuery(preset.dest.name);
                  setDestinationSuggestions([]);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {routeRiskResults.some((r) => r.highRiskCount > 0) && (
        <div className="danger-banner">
          <AlertTriangle size={18} className="danger-banner-icon" />
          <div>
            <div className="danger-banner-title">
              High-risk corridor detected along alternate path — prefer the Green route
            </div>
            <div className="danger-banner-sub">
              {routeRiskResults.reduce((sum, r) => Math.max(sum, r.nearbyIncidents), 0)} recent incident reports mapped within 500 m.
            </div>
          </div>
        </div>
      )}



  {/* Smart Journey Check-in */}
  <div className="card">
    <div className="card-header-row">
      <span className="field-label">
        <Clock size={14} /> Smart Journey Check-in
      </span>
      <span className="mini-tag">Safety Monitor</span>
    </div>

    <p className="safe-route-sub">
      Plan your journey and confirm when you reach safely.
    </p>

    <div className="journey-route-summary">
  <div className="journey-location">
    <span className="journey-location-label">FROM</span>
    <strong title={selectedStart?.name || ''}>
      {selectedStart?.name || 'Select start location'}
    </strong>
  </div>

  <div className="journey-route-divider">↓</div>

  <div className="journey-location">
    <span className="journey-location-label">TO</span>
    <strong title={selectedDestination?.name || ''}>
      {selectedDestination?.name || 'Select destination'}
    </strong>
  </div>
</div>

    <label className="field-label" htmlFor="journey-arrival">
      Expected Arrival Time
    </label>
    <input
      id="journey-arrival"
      type="datetime-local"
      className="input-control input-control--sm"
      value={journeyArrival}
      onChange={(e) => setJourneyArrival(e.target.value)}
    />

    <button
      type="button"
      className="btn-resolve"
      style={{ width: '100%', marginTop: 12 }}
      onClick={handleStartJourney}
      disabled={journeyLoading}
    >
      {journeyLoading ? 'Starting Journey...' : 'Start Journey'}
    </button>

    {journeyMessage && (
      <p className="safe-route-sub" role="status">
        {journeyMessage}
      </p>
    )}

    <div className="divider-line" />

    
<div className="field-label">Your Saved Journeys</div>

{journeys.length === 0 ? (
  <p className="safe-route-sub">No journeys created yet.</p>
) : (
  journeys.map((journey) => {
    const remaining =
      new Date(journey.expected_arrival).getTime() - currentTime;

    const arrivalReached = remaining <= 0;
    const isActive = journey.status === 'active';

    return (
      <div
        key={journey.id}
        className="safe-route-sub"
        style={{
          padding: '12px 0',
          borderBottom: '1px solid #E2E8F0'
        }}
      >
        <strong>
          {journey.start_location} → {journey.destination}
        </strong>

        <p>
          Arrival: {new Date(journey.expected_arrival).toLocaleString()}
        </p>

        <p>
          Status: <strong>{journey.status.replace('_', ' ')}</strong>
        </p>

        {isActive && (
          <>
            <p style={{
              color: arrivalReached ? '#E11D48' : '#059669',
              fontWeight: 700
            }}>
              {getJourneyCountdown(journey.expected_arrival, currentTime)}
            </p>

            {arrivalReached && (
              <div style={{
                padding: 12,
                background: '#FFF1F2',
                borderRadius: 10,
                marginTop: 10
              }}>
                <strong>Have you reached safely?</strong>
                <p>Please confirm your arrival.</p>

                <div className="urgent-actions">
                  <button
                    type="button"
                    className="btn-resolve"
                    onClick={() => handleJourneyAction(journey.id, 'safe')}
                  >
                    <CheckCircle2 size={14} /> Yes, I'm Safe
                  </button>

                  <button
                    type="button"
                    className="btn-resolve"
                    onClick={() => handleJourneyAction(journey.id, 'help')}
                  >
                    <AlertTriangle size={14} /> I Need Help
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {isActive && !arrivalReached && (
          <div className="urgent-actions">
            <button
              type="button"
              className="btn-resolve"
              onClick={() => handleJourneyAction(journey.id, 'safe')}
            >
              <CheckCircle2 size={14} /> Reached Safely
            </button>

            <button
              type="button"
              className="btn-resolve"
              onClick={() => handleJourneyAction(journey.id, 'help')}
            >
              <AlertTriangle size={14} /> Need Help
            </button>

            <button
              type="button"
              className="chip"
              onClick={() => handleJourneyAction(journey.id, 'cancel')}
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    );
  })
)}

<button
  type="button"
  className="chip"
  onClick={loadJourneys}
  style={{ marginTop: 10 }}
>
  <RefreshCw size={13} /> Refresh Journeys
</button>
  </div>

        
  {/* Interactive Leaflet Map */}
  <div className="map-card">
    <div ref={mapContainerRef} className="leaflet-container-box" />

    <div className="map-legend-bar">
      <span className="legend-count">
        {reports.length} incident pins
      </span>
      <span className="legend-count">
        {routeOptions.length} road routes found
      </span>
    </div>
  </div>

  {/* Dynamic Road Route Results */}
  <div className="safe-route-card">
    <div>
      <div className="safe-route-title">
        Available Road Routes
      </div>

      {loadingRoute && (
        <div className="safe-route-sub">
          Calculating road routes...
        </div>
      )}

      {routeError && (
        <div className="safe-route-sub">
          {routeError}
        </div>
      )}


      {!loadingRoute && !routeError && routeRiskResults.map((route, index) => {
        const isSafest = index === 0 && (routeRiskResults.length > 1 || route.highRiskCount === 0);
        return (
          <div
            className="safe-route-sub"
            key={index}
            style={{
              marginTop: 8,
              padding: '8px 10px',
              borderRadius: 10,
              background: isSafest ? '#ECFDF5' : '#FFF1F2',
              border: `1px solid ${isSafest ? '#A7F3D0' : '#FECDD3'}`,
              color: isSafest ? '#065F46' : '#9F1239',
            }}
          >
            <strong>
              {isSafest ? '✅ Safest Route' : '⚠️ Higher-Risk Route'} — {route.distanceKm} km • {route.durationMinutes} mins
            </strong>

            <div>
              Nearby incidents (within 500 m): {route.nearbyIncidents}
            </div>

            <div>
              High: {route.highRiskCount} • Medium: {route.mediumRiskCount} • Low: {route.lowRiskCount}
            </div>
          </div>
        );
      })}


      {!loadingRoute && !routeError && routeOptions.length === 0 && (
        <div className="safe-route-sub">
          Enter and select both locations to view road routes.
        </div>
      )}
    </div>
  </div>

    
      {/* Gemini AI Risk Summary Card */}
      <div className="ai-card">
        <div className="ai-card-header">
          <div className="ai-title-wrap">
            <Sparkles size={16} color="#F59E0B" />
            <span className="ai-title">Gemini AI Risk Summary</span>
          </div>
          <div className="ai-header-right">
            <span className="ai-badge">
              {insights?.source === 'gemini-api' ? 'Live Gemini' : 'AI Risk Engine'}
            </span>
            <button
              type="button"
              className="icon-refresh-btn"
              onClick={fetchAIInsights}
              disabled={loadingAI}
              aria-label="Refresh AI insights"
            >
              <RefreshCw size={13} className={loadingAI ? 'spin' : ''} />
            </button>
          </div>
        </div>

        {insights ? (
          <div className="ai-body">
            <p className="ai-headline">&ldquo;{insights.headline}&rdquo;</p>
            <p className="ai-summary">{insights.summary}</p>
            <div className="ai-rec">
              <strong>AI Route Advice:</strong> {insights.recommendation}
            </div>
          </div>
        ) : (
          <p className="ai-summary">Analyzing recent Bengaluru transit reports...</p>
        )}
      </div>
    </div>
  );
}
