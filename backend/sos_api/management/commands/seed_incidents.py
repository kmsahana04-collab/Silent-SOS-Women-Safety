from django.core.management.base import BaseCommand
from sos_api.models import IncidentReport

SEED_REPORTS = [
    {
        'latitude': 12.9177,
        'longitude': 77.6238,
        'location_name': 'Silk Board Junction',
        'transit_info': 'Bus 500K',
        'incident_time': '9:45 PM',
        'description': 'Man in dark jacket persistently blocking exit door and staring inside crowded Bus 500K near Silk Board.',
        'severity': 'high',
    },
    {
        'latitude': 12.9184,
        'longitude': 77.6226,
        'location_name': 'Silk Board Junction',
        'transit_info': 'Bus 500D',
        'incident_time': '10:15 PM',
        'description': 'Group of men making lewd remarks at passengers waiting under the poorly lit Silk Board flyover bay.',
        'severity': 'high',
    },
    {
        'latitude': 12.9169,
        'longitude': 77.6249,
        'location_name': 'Silk Board Junction',
        'transit_info': 'Auto KA-01-4821',
        'incident_time': '9:20 PM',
        'description': 'Auto driver refused meter and took an unlit service lane detour before passenger exited at signal.',
        'severity': 'high',
    },
    {
        'latitude': 12.9181,
        'longitude': 77.6254,
        'location_name': 'Silk Board Junction',
        'transit_info': 'Pedestrian / Bus Stop',
        'incident_time': '10:40 PM',
        'description': 'Two-wheeler rider slowed down repeatedly and followed a student walking toward BTM bus shelter.',
        'severity': 'high',
    },
    {
        'latitude': 12.9172,
        'longitude': 77.6219,
        'location_name': 'Silk Board Junction',
        'transit_info': 'Bus 356C',
        'incident_time': '9:05 PM',
        'description': 'Inappropriate touching reported in standing aisle during peak night boarding at Silk Board.',
        'severity': 'medium',
    },
    {
        'latitude': 12.9190,
        'longitude': 77.6242,
        'location_name': 'Silk Board Junction',
        'transit_info': 'Pedestrian',
        'incident_time': '10:55 PM',
        'description': 'Broken street lights along outer ring road service lane creating blind spot behind bus bay.',
        'severity': 'medium',
    },
    {
        'latitude': 12.9767,
        'longitude': 77.5713,
        'location_name': 'Majestic Bus Stand',
        'transit_info': 'BMTC Platform 12',
        'incident_time': '9:50 PM',
        'description': 'Aggressive touts cornering solo female commuters near Platform 12 exit ramp.',
        'severity': 'high',
    },
    {
        'latitude': 12.9775,
        'longitude': 77.5724,
        'location_name': 'Majestic Bus Stand',
        'transit_info': 'Bus 401K',
        'incident_time': '8:35 PM',
        'description': 'Intoxicated passenger verbally harassing women seated near the front aisle.',
        'severity': 'high',
    },
    {
        'latitude': 12.9759,
        'longitude': 77.5705,
        'location_name': 'Majestic Bus Stand',
        'transit_info': 'Subway Underpass',
        'incident_time': '9:15 PM',
        'description': 'Flickering lights and lack of security patrol in pedestrian subway connecting metro to bus bays.',
        'severity': 'medium',
    },
    {
        'latitude': 12.9756,
        'longitude': 77.6066,
        'location_name': 'MG Road',
        'transit_info': 'Metro Exit B / Auto Stand',
        'incident_time': '10:10 PM',
        'description': 'Unwanted catcalling near side lane behind Brigade Road intersection after shops closed.',
        'severity': 'medium',
    },
    {
        'latitude': 12.9742,
        'longitude': 77.6082,
        'location_name': 'MG Road',
        'transit_info': 'Cab / Pickup Zone',
        'incident_time': '8:50 PM',
        'description': 'Minor verbal intimidation by loiterers near dark parking bay; police patrol arrived within 5 mins.',
        'severity': 'low',
    },
    {
        'latitude': 12.9964,
        'longitude': 77.6615,
        'location_name': 'Tin Factory',
        'transit_info': 'Bus 500CA',
        'incident_time': '9:30 PM',
        'description': 'Crowded bus boarding chaos; man attempted to grab phone and shoulder near rear door.',
        'severity': 'high',
    },
    {
        'latitude': 12.9955,
        'longitude': 77.6602,
        'location_name': 'Tin Factory',
        'transit_info': 'Pedestrian Skywalk',
        'incident_time': '10:05 PM',
        'description': 'Unlit skywalk staircase with poor visibility and no CCTV coverage.',
        'severity': 'medium',
    },
    {
        'latitude': 12.9634,
        'longitude': 77.5762,
        'location_name': 'KR Market',
        'transit_info': 'Bus 210N',
        'incident_time': '8:20 PM',
        'description': 'Persistent staring and following from market bus bay toward flyover footpath.',
        'severity': 'medium',
    },
    {
        'latitude': 12.9279,
        'longitude': 77.6271,
        'location_name': 'Madiwala Checkpost',
        'transit_info': 'Bus 500K',
        'incident_time': '9:40 PM',
        'description': 'Harassment near rear door while Bus 500K slowed down approaching Madiwala market junction.',
        'severity': 'high',
    },
]


def seed_default_reports(force=False):
    """Populate database with 15 realistic Bengaluru incident reports if empty (or forced)."""
    if force:
        IncidentReport.objects.all().delete()
    elif IncidentReport.objects.exists():
        return 0

    objects = [IncidentReport(**item) for item in SEED_REPORTS]
    IncidentReport.objects.bulk_create(objects)
    return len(objects)


class Command(BaseCommand):
    help = 'Seed the SQLite database with 15 realistic Bengaluru safety incident reports.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--reset',
            action='store_true',
            help='Delete existing incident reports before seeding.',
        )

    def handle(self, *args, **options):
        created = seed_default_reports(force=options['reset'])
        if created:
            self.stdout.write(self.style.SUCCESS(f'Successfully seeded {created} Bengaluru incident reports.'))
        else:
            self.stdout.write(self.style.WARNING('Incident reports already exist; skipped seeding (use --reset to overwrite).'))
