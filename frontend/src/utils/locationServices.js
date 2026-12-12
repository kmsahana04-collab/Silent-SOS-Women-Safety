
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving';


export async function searchLocations(query) {
  if (!query || query.trim().length < 3) return [];

  const params = new URLSearchParams({
    q: query.trim(),
    limit: '5',
    lat: '12.935',
    lon: '77.624',
  });

  const response = await fetch(
    `https://photon.komoot.io/api/?${params}`
  );

  if (!response.ok) {
    throw new Error('Location search failed. Please try again.');
  }

  const data = await response.json();

  return (data.features || [])
    .filter((place) => place.properties?.country === 'India')
    .map((place) => ({
      name: [
        place.properties.name,
        place.properties.city,
        place.properties.state,
        place.properties.country,
      ].filter(Boolean).join(', '),
      lat: place.geometry.coordinates[1],
      lng: place.geometry.coordinates[0],
    }));
}


export async function getRoadRoutes(start, destination) {
  if (!start || !destination) {
    throw new Error('Please select both locations.');
  }

  const coordinates = `${start.lng},${start.lat};${destination.lng},${destination.lat}`;

  const params = new URLSearchParams({
    alternatives: 'true',
    overview: 'full',
    geometries: 'geojson',
    steps: 'true',
  });

  const response = await fetch(
    `${OSRM_URL}/${coordinates}?${params}`
  );

  if (!response.ok) {
    throw new Error('Could not calculate the road route.');
  }

  const data = await response.json();

  if (data.code !== 'Ok' || !data.routes?.length) {
    throw new Error('No road route found between these locations.');
  }

  return data.routes.map((route) => ({
    name: 'Road route',
    distanceKm: (route.distance / 1000).toFixed(1),
    durationMinutes: Math.round(route.duration / 60),
    coords: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
  }));
}
