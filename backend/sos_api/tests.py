from datetime import timedelta
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from .management.commands.seed_incidents import seed_default_reports
from .models import IncidentReport, SOSAlert


class SilentSOSTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_device_sos_and_guardian_pairing_flow(self):
        # Unauthenticated SOS requests must be rejected
        unauth_res = self.client.get(reverse('sos-list-create'))
        self.assertEqual(unauth_res.status_code, status.HTTP_401_UNAUTHORIZED)

        # User creates anonymous device account
        dev_res = self.client.post(reverse('create-device-account'), {}, format='json')
        self.assertEqual(dev_res.status_code, status.HTTP_201_CREATED)
        user_token = dev_res.data['token']

        # User triggers Silent SOS (preserves display name Sahana)
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {user_token}')
        sos_res = self.client.post(
            reverse('sos-list-create'),
            {
                'user_name': 'Sahana',
                'latitude': 12.9756,
                'longitude': 77.6066,
                'location_name': 'MG Road',
                'transit_info': 'Bus 500K',
                'audio_status': 'Recording (2:00 silent buffer)',
            },
            format='json',
        )
        self.assertEqual(sos_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(sos_res.data['user_name'], 'Sahana')
        alert_id = sos_res.data['id']
        self.assertTrue(sos_res.data['is_active'])

        # User uploads recorded audio evidence clip
        clip = SimpleUploadedFile('sos.webm', b'WEBM-AUDIO-BYTES', content_type='audio/webm')
        audio_res = self.client.post(
            reverse('sos-audio', args=[alert_id]),
            {'audio': clip, 'audio_status': '2:00 Silent Evidence Saved'},
            format='multipart',
        )
        self.assertEqual(audio_res.status_code, status.HTTP_200_OK)
        self.assertTrue(audio_res.data['has_audio'])

        # User generates Guardian invitation code
        inv_res = self.client.post(reverse('create-guardian-invitation'), {}, format='json')
        self.assertEqual(inv_res.status_code, status.HTTP_201_CREATED)
        code = inv_res.data['invitation_code']

        # Guardian registers and links via invitation code
        reg_res = self.client.post(
            reverse('register-user'),
            {'username': 'amma_guardian', 'email': 'amma@example.com', 'password': 'Password123!'},
            format='json',
        )
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        guardian_token = reg_res.data['token']

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {guardian_token}')
        join_res = self.client.post(
            reverse('join-as-guardian'),
            {'invitation_code': code},
            format='json',
        )
        self.assertEqual(join_res.status_code, status.HTTP_200_OK)

        # Guardian dashboard shows linked user's active SOS and audio
        dash_res = self.client.get(reverse('guardian-dashboard'))
        self.assertEqual(dash_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(dash_res.data['alerts']), 1)
        self.assertEqual(len(dash_res.data['linked_users']), 1)
        self.assertTrue(dash_res.data['alerts'][0]['has_audio'])

        # Guardian can stream the uploaded audio clip
        get_audio_res = self.client.get(reverse('sos-audio', args=[alert_id]))
        self.assertEqual(get_audio_res.status_code, status.HTTP_200_OK)
        b''.join(get_audio_res.streaming_content)

        # Clean up uploaded media file after test
        SOSAlert.objects.get(pk=alert_id).audio_clip.delete(save=False)

        # Guardian resolves SOS alert
        resolve_res = self.client.post(reverse('guardian-resolve-alert', args=[alert_id]), {}, format='json')
        self.assertEqual(resolve_res.status_code, status.HTTP_200_OK)
        self.assertFalse(SOSAlert.objects.get(pk=alert_id).is_active)

    def test_smart_journey_checkin_and_auto_escalation(self):
        dev_res = self.client.post(reverse('create-device-account'), {}, format='json')
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {dev_res.data['token']}")

        # Create overdue journey (expected arrival in past)
        past_arrival = (timezone.now() - timedelta(minutes=2)).isoformat()
        create_res = self.client.post(
            reverse('journey-list-create'),
            {
                'user_name': 'Sahana',
                'start_location': 'MG Road',
                'start_latitude': 12.9756,
                'start_longitude': 77.6066,
                'destination': 'HSR Sector 2',
                'destination_latitude': 12.9121,
                'destination_longitude': 77.6446,
                'expected_arrival': past_arrival,
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)

        # Listing journeys auto-escalates overdue journey
        list_res = self.client.get(reverse('journey-list-create'))
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.data[0]['status'], 'escalated')

        jid = create_res.data['id']
        help_res = self.client.patch(reverse('journey-action', args=[jid]), {'action': 'help'}, format='json')
        self.assertEqual(help_res.status_code, status.HTTP_200_OK)
        self.assertEqual(help_res.data['status'], 'help_requested')

    def test_seed_incidents_and_report_creation(self):
        self.assertEqual(IncidentReport.objects.count(), 15)
        self.assertEqual(seed_default_reports(force=False), 0)
        self.assertEqual(seed_default_reports(force=True), 15)
        self.assertEqual(IncidentReport.objects.count(), 15)

        report_payload = {
            'latitude': 12.9177,
            'longitude': 77.6238,
            'location_name': 'Silk Board Junction',
            'transit_info': 'Bus 500K',
            'incident_time': '9:55 PM',
            'description': 'Man in blue shirt harassing near back door',
        }
        res = self.client.post(reverse('report-list-create'), report_payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['severity'], 'high')
        self.assertEqual(IncidentReport.objects.count(), 16)

    def test_ai_insights_fallback(self):
        seed_default_reports()
        res = self.client.get(reverse('ai-insights'), {'start': 'College', 'destination': 'PG', 'time': '9:00 PM'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('Silk Board Junction', res.data['headline'])
        self.assertEqual(res.data['total_reports_analyzed'], 15)
