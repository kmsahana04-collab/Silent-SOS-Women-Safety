
from django.db import models
from django.conf import settings


class SOSAlert(models.Model):
    """Represents a silent SOS emergency trigger from a user."""

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sos_alerts',
        null=True,
        blank=True,
    )
    user_name = models.CharField(max_length=120, default='Sahana')
    latitude = models.FloatField()
    longitude = models.FloatField()
    location_name = models.CharField(max_length=255)
    transit_info = models.CharField(max_length=255, blank=True, default='')
    audio_status = models.CharField(
        max_length=120,
        default='Recording (2:00 silent buffer)',
    )
    audio_clip = models.FileField(
        upload_to='sos_audio/',
        null=True,
        blank=True,
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"SOS({self.user_name} @ {self.location_name})"


class IncidentReport(models.Model):
    """Represents an anonymous community safety incident report."""

    SEVERITY_HIGH = 'high'
    SEVERITY_MEDIUM = 'medium'
    SEVERITY_LOW = 'low'

    SEVERITY_CHOICES = [
        (SEVERITY_HIGH, 'High'),
        (SEVERITY_MEDIUM, 'Medium'),
        (SEVERITY_LOW, 'Low'),
    ]

    latitude = models.FloatField()
    longitude = models.FloatField()
    location_name = models.CharField(max_length=255)
    transit_info = models.CharField(max_length=255, blank=True, default='')
    incident_time = models.CharField(max_length=64)
    description = models.TextField()
    severity = models.CharField(
        max_length=16,
        choices=SEVERITY_CHOICES,
        default=SEVERITY_MEDIUM,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Report({self.location_name} [{self.severity}])"


class Journey(models.Model):
    """Stores a user's planned journey and safety check-in status."""

    STATUS_ACTIVE = 'active'
    STATUS_SAFE = 'safe'
    STATUS_HELP_REQUESTED = 'help_requested'
    STATUS_CANCELLED = 'cancelled'
    STATUS_ESCALATED = 'escalated'

    STATUS_CHOICES = [
        (STATUS_ACTIVE, 'Active'),
        (STATUS_SAFE, 'Reached Safely'),
        (STATUS_HELP_REQUESTED, 'Help Requested'),
        (STATUS_CANCELLED, 'Cancelled'),
        (STATUS_ESCALATED, 'Escalated'),
    ]

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='journeys',
        null=True,
        blank=True,
    )
    user_name = models.CharField(max_length=120, default='Sahana')

    start_location = models.CharField(max_length=255)
    start_latitude = models.FloatField()
    start_longitude = models.FloatField()

    destination = models.CharField(max_length=255)
    destination_latitude = models.FloatField()
    destination_longitude = models.FloatField()

    expected_arrival = models.DateTimeField()

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_ACTIVE,
    )

    checked_in_at = models.DateTimeField(null=True, blank=True)
    reminder_sent_at = models.DateTimeField(null=True, blank=True)
    escalation_sent_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Journey({self.user_name}: {self.start_location} to {self.destination})"


class TrustedGuardian(models.Model):
    """Links a user's account to an approved guardian account."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='trusted_guardians',
    )
    guardian = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='guardian_for',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'guardian')

    def __str__(self):
        return f"{self.guardian} is guardian for {self.user}"


class GuardianInvitation(models.Model):
    """Stores a one-time, expiring guardian invitation."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='guardian_invitations',
    )
    code_hash = models.CharField(max_length=64, unique=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Guardian invitation for {self.user}"
