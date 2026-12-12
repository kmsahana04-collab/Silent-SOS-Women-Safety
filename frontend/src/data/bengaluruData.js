export const BENGALURU_LOCATIONS = [
  { name: 'MG Road', lat: 12.9756, lng: 77.6066 },
  { name: 'Silk Board Junction', lat: 12.9177, lng: 77.6238 },
  { name: 'Majestic Bus Stand', lat: 12.9767, lng: 77.5713 },
  { name: 'Koramangala (College)', lat: 12.9352, lng: 77.6245 },
  { name: 'HSR Sector 2 (PG)', lat: 12.9121, lng: 77.6446 },
  { name: 'Madiwala Checkpost', lat: 12.9279, lng: 77.6271 },
  { name: 'Tin Factory', lat: 12.9964, lng: 77.6615 },
  { name: 'KR Market', lat: 12.9634, lng: 77.5762 },
  { name: 'Indiranagar 100ft Rd', lat: 12.9784, lng: 77.6408 },
];

export const ROUTE_PRESETS = {
  'College (Koramangala)->PG (HSR Sector 2)': {
    highRisk: {
      name: 'Via Madiwala & Silk Board Underpass',
      duration: '24 mins • 5.8 km',
      warning: '⚠️ 14 harassment reports in last 30 days — Avoid, take alternate route',
      coords: [
        [12.9352, 77.6245],
        [12.9279, 77.6271],
        [12.9218, 77.6252],
        [12.9177, 77.6238],
        [12.9148, 77.6345],
        [12.9121, 77.6446],
      ],
    },
    safeRoute: {
      name: 'Via Koramangala 1st Block & Agara Main Rd',
      duration: '26 mins • 6.3 km',
      badge: 'Well-lit • CCTV & Patrols • Low Incident',
      coords: [
        [12.9352, 77.6245],
        [12.9315, 77.6345],
        [12.9255, 77.6425],
        [12.9195, 77.6462],
        [12.9121, 77.6446],
      ],
    },
  },
  'MG Road Metro->PG (HSR Sector 2)': {
    highRisk: {
      name: 'Via Richmond Circle & Silk Board Flyover',
      duration: '34 mins • 9.4 km',
      warning: '⚠️ 14 harassment reports in last 30 days — Avoid, take alternate route',
      coords: [
        [12.9756, 77.6066],
        [12.9592, 77.6041],
        [12.9385, 77.6188],
        [12.9279, 77.6271],
        [12.9177, 77.6238],
        [12.9121, 77.6446],
      ],
    },
    safeRoute: {
      name: 'Via Domlur & Indiranagar 100ft Arterial Rd',
      duration: '35 mins • 10.1 km',
      badge: 'Well-lit • Commercial Corridor • Pink Hoysala Zone',
      coords: [
        [12.9756, 77.6066],
        [12.9722, 77.6248],
        [12.9612, 77.6388],
        [12.9412, 77.6415],
        [12.9255, 77.6445],
        [12.9121, 77.6446],
      ],
    },
  },
  'Majestic Bus Stand->College (Koramangala)': {
    highRisk: {
      name: 'Via KR Market & Lalbagh West Gate',
      duration: '31 mins • 8.6 km',
      warning: '⚠️ 14 harassment reports in last 30 days — Avoid, take alternate route',
      coords: [
        [12.9767, 77.5713],
        [12.9634, 77.5762],
        [12.9488, 77.5882],
        [12.9362, 77.6085],
        [12.9352, 77.6245],
      ],
    },
    safeRoute: {
      name: 'Via MG Road Metro & Koramangala 80ft Rd',
      duration: '33 mins • 9.2 km',
      badge: 'Well-lit • Metro Feeder • Active Street Frontage',
      coords: [
        [12.9767, 77.5713],
        [12.9756, 77.6066],
        [12.9615, 77.6215],
        [12.9465, 77.6262],
        [12.9352, 77.6245],
      ],
    },
  },
  'Majestic Bus Stand->PG (HSR Sector 2)': {
    highRisk: {
      name: 'Via KR Market, Madiwala & Silk Board',
      duration: '42 mins • 12.1 km',
      warning: '⚠️ 14 harassment reports in last 30 days — Avoid, take alternate route',
      coords: [
        [12.9767, 77.5713],
        [12.9634, 77.5762],
        [12.9279, 77.6271],
        [12.9177, 77.6238],
        [12.9121, 77.6446],
      ],
    },
    safeRoute: {
      name: 'Via MG Road Metro, Domlur & Agara Main Rd',
      duration: '44 mins • 12.9 km',
      badge: 'Well-lit • Metro + Arterial Road • Low Incident',
      coords: [
        [12.9767, 77.5713],
        [12.9756, 77.6066],
        [12.9612, 77.6388],
        [12.9255, 77.6445],
        [12.9121, 77.6446],
      ],
    },
  },
  'MG Road Metro->College (Koramangala)': {
    highRisk: {
      name: 'Via Shanthinagar & Adugodi Back Lanes',
      duration: '22 mins • 5.9 km',
      warning: '⚠️ 14 harassment reports in last 30 days — Avoid, take alternate route',
      coords: [
        [12.9756, 77.6066],
        [12.9592, 77.6041],
        [12.9445, 77.6112],
        [12.9352, 77.6245],
      ],
    },
    safeRoute: {
      name: 'Via Trinity Circle & Koramangala 80ft Rd',
      duration: '23 mins • 6.4 km',
      badge: 'Well-lit • Commercial Main Road • High Footfall',
      coords: [
        [12.9756, 77.6066],
        [12.9732, 77.6198],
        [12.9542, 77.6265],
        [12.9352, 77.6245],
      ],
    },
  },
};

export const TRUSTED_CONTACTS = [
  { name: 'Amma (Mother)', role: 'Primary Guardian', phone: '+91 98450 •••12', status: 'SMS + Live Pin Sent' },
  { name: 'Karthik (Brother)', role: 'Family Contact', phone: '+91 98801 •••48', status: 'Push Alert Delivered' },
  { name: 'Divya (Friend)', role: 'Hostel Buddy', phone: '+91 99002 •••79', status: 'Live Audio Link Ready' },
];

export const NEARBY_VOLUNTEERS = [
  { name: 'Ananya R.', badge: 'Verified SafeWalk Volunteer', distance: '320 m away', eta: '2 min', offsetLat: 0.0021, offsetLng: 0.0018, status: 'Heading to pin' },
  { name: 'Inspector Kavitha', badge: 'Pink Hoysala Beat #14', distance: '680 m away', eta: '3 min', offsetLat: -0.0032, offsetLng: 0.0029, status: 'Dispatched' },
  { name: 'Rohan M.', badge: 'Community First Responder', distance: '890 m away', eta: '5 min', offsetLat: 0.0018, offsetLng: -0.0041, status: 'Standby' },
];
