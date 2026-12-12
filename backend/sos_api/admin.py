from django.contrib import admin
from .models import IncidentReport, SOSAlert


@admin.register(SOSAlert)
class SOSAlertAdmin(admin.ModelAdmin):
    list_display = ('id', 'user_name', 'location_name', 'transit_info', 'audio_status', 'is_active', 'created_at')
    list_filter = ('is_active',)


@admin.register(IncidentReport)
class IncidentReportAdmin(admin.ModelAdmin):
    list_display = ('id', 'location_name', 'transit_info', 'incident_time', 'severity', 'created_at')
    list_filter = ('severity',)
