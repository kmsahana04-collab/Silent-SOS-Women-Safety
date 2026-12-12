from django.urls import path
from . import views

urlpatterns = [
    path('health/', views.health_check, name='health-check'),

    path('auth/register/', views.register_user, name='register-user'),
    path('auth/login/', views.login_user, name='login-user'),
    path(
    'guardian/invite/',
    views.create_guardian_invitation,
    name='create-guardian-invitation'
    ),
    path(
        'guardian/join/',
        views.join_as_guardian,
        name='join-as-guardian'
    ),

    path('sos/', views.sos_list_create, name='sos-list-create'),
    path('sos/resolve-all/', views.sos_resolve_all, name='sos-resolve-all'),
    path('sos/<int:pk>/', views.sos_detail, name='sos-detail'),
    path('sos/<int:pk>/audio/', views.sos_audio, name='sos-audio'),
    path('reports/', views.report_list_create, name='report-list-create'),
    path('ai-insights/', views.ai_insights, name='ai-insights'),
    path('journeys/', views.journey_list_create, name='journey-list-create'),
    path('journeys/<int:pk>/action/', views.journey_action, name='journey-action'),
    path(
    'guardian/dashboard/',
    views.guardian_dashboard,
    name='guardian-dashboard'
    ),
    path('guardian/alerts/<int:pk>/resolve/', views.guardian_resolve_alert, name='guardian-resolve-alert'),
    path('guardian/journeys/<int:pk>/resolve/', views.guardian_resolve_journey, name='guardian-resolve-journey'),
    path('auth/device/', views.create_device_account, name='create-device-account'),
]