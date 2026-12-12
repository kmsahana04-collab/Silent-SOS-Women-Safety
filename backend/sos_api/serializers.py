from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import IncidentReport, Journey, SOSAlert

User = get_user_model()

HIGH_RISK_KEYWORDS = (
    'harass', 'stalk', 'grope', 'follow', 'threat', 'grab',
    'assault', 'drunk', 'cornered', 'force', 'attack', 'touch',
)


def infer_severity(description: str) -> str:
    """Infer incident severity from description keywords when not explicitly provided."""
    text = (description or '').lower()
    if any(word in text for word in HIGH_RISK_KEYWORDS):
        return IncidentReport.SEVERITY_HIGH
    if any(word in text for word in ('dark', 'street light', 'isolated', 'stare', 'catcall')):
        return IncidentReport.SEVERITY_MEDIUM
    return IncidentReport.SEVERITY_MEDIUM


class SOSAlertSerializer(serializers.ModelSerializer):
    owner_username = serializers.ReadOnlyField(source='owner.username')
    has_audio = serializers.SerializerMethodField()

    class Meta:
        model = SOSAlert
        fields = [
            'id',
            'owner_username',
            'user_name',
            'latitude',
            'longitude',
            'location_name',
            'transit_info',
            'audio_status',
            'has_audio',
            'is_active',
            'created_at',
        ]
        read_only_fields = ['id', 'owner_username', 'has_audio', 'created_at']

    def get_has_audio(self, obj):
        return bool(obj.audio_clip)


class IncidentReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = IncidentReport
        fields = [
            'id',
            'latitude',
            'longitude',
            'location_name',
            'transit_info',
            'incident_time',
            'description',
            'severity',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']

    def create(self, validated_data):
        if 'severity' not in self.initial_data or not self.initial_data.get('severity'):
            validated_data['severity'] = infer_severity(validated_data.get('description', ''))
        return super().create(validated_data)


class JourneySerializer(serializers.ModelSerializer):
    owner_username = serializers.ReadOnlyField(source='owner.username')

    class Meta:
        model = Journey
        fields = [
            'id',
            'owner_username',
            'user_name',
            'start_location',
            'start_latitude',
            'start_longitude',
            'destination',
            'destination_latitude',
            'destination_longitude',
            'expected_arrival',
            'status',
            'checked_in_at',
            'reminder_sent_at',
            'escalation_sent_at',
            'created_at',
        ]
        read_only_fields = [
            'id',
            'owner_username',
            'status',
            'checked_in_at',
            'reminder_sent_at',
            'escalation_sent_at',
            'created_at',
        ]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        min_length=8,
    )

    class Meta:
        model = User
        fields = ['username', 'email', 'password']

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
        )
