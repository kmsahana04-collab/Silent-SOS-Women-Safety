from django.db import migrations
from sos_api.management.commands.seed_incidents import SEED_REPORTS


def seed_incidents_forward(apps, schema_editor):
    IncidentReport = apps.get_model('sos_api', 'IncidentReport')
    if not IncidentReport.objects.exists():
        IncidentReport.objects.bulk_create([IncidentReport(**item) for item in SEED_REPORTS])


def seed_incidents_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('sos_api', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(seed_incidents_forward, seed_incidents_reverse),
    ]
