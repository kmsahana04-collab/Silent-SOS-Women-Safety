
import hashlib
import secrets
from datetime import timedelta

from django.http import FileResponse
from django.utils import timezone
from django.contrib.auth import authenticate
from django.contrib.auth import get_user_model

from rest_framework import status
from rest_framework.decorators import (
    api_view,
    authentication_classes,
    parser_classes,
    permission_classes,
)
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.authentication import TokenAuthentication
from rest_framework.authtoken.models import Token

from .gemini_service import analyze_risk_patterns

from .models import (
    IncidentReport,
    SOSAlert,
    Journey,
    TrustedGuardian,
    GuardianInvitation,
)

from .serializers import (
    IncidentReportSerializer,
    SOSAlertSerializer,
    JourneySerializer,
    RegisterSerializer,
)


# --------------------------------
# HEALTH CHECK
# --------------------------------

@api_view(['GET'])
def health_check(request):
    return Response({
        'status': 'ok',
        'service': 'silent-sos-api'
    })


# --------------------------------
# SOS ALERTS
# --------------------------------

@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def sos_resolve_all(request):

    updated = SOSAlert.objects.filter(
        owner=request.user,
        is_active=True
    ).update(is_active=False)

    return Response({'resolved_count': updated})

@api_view(['PATCH', 'DELETE'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def sos_detail(request, pk):

    try:
        alert = SOSAlert.objects.get(
            pk=pk,
            owner=request.user
        )
    except SOSAlert.DoesNotExist:
        return Response(
            {'detail': 'SOS alert not found.'},
            status=status.HTTP_404_NOT_FOUND
        )

    if request.method == 'DELETE':
        alert.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = SOSAlertSerializer(
        alert,
        data=request.data,
        partial=True
    )

    if serializer.is_valid():
        serializer.save(owner=request.user)
        return Response(serializer.data)

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )

# --------------------------------
# INCIDENT REPORTS
# --------------------------------

@api_view(['GET', 'POST'])
def report_list_create(request):

    if request.method == 'GET':
        reports = IncidentReport.objects.all()
        serializer = IncidentReportSerializer(
            reports,
            many=True
        )
        return Response(serializer.data)

    serializer = IncidentReportSerializer(data=request.data)

    if serializer.is_valid():
        report = serializer.save()
        return Response(
            IncidentReportSerializer(report).data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


# --------------------------------
# AI RISK INSIGHTS
# --------------------------------

@api_view(['GET', 'POST'])
def ai_insights(request):

    params = (
        request.data
        if request.method == 'POST'
        else request.query_params
    )

    start = params.get(
        'start',
        'College (Koramangala)'
    )

    destination = params.get(
        'destination',
        'PG (HSR Sector 2)'
    )

    time_label = params.get('time', '9:00 PM')

    reports = list(IncidentReport.objects.all())

    insights = analyze_risk_patterns(
        reports,
        start=start,
        destination=destination,
        time_label=time_label,
    )

    return Response(insights)


# --------------------------------
# SMART JOURNEY CHECK-IN
# --------------------------------

def _resolve_display_name(user, submitted_name=None):
    if submitted_name and submitted_name.strip():
        return submitted_name.strip()
    if user.username.startswith('sos_device_'):
        return 'Sahana'
    return user.username


def _escalate_overdue_journeys(user_ids):
    """Auto-escalate active journeys whose expected arrival time has passed."""
    now = timezone.now()
    Journey.objects.filter(
        owner_id__in=user_ids,
        status=Journey.STATUS_ACTIVE,
        expected_arrival__lte=now,
    ).update(
        status=Journey.STATUS_ESCALATED,
        escalation_sent_at=now,
    )


@api_view(['GET', 'POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def journey_list_create(request):

    if request.method == 'GET':
        _escalate_overdue_journeys([request.user.id])
        journeys = Journey.objects.filter(
            owner=request.user
        )

        serializer = JourneySerializer(
            journeys,
            many=True
        )
        return Response(serializer.data)

    serializer = JourneySerializer(data=request.data)

    if serializer.is_valid():
        display_name = _resolve_display_name(
            request.user,
            serializer.validated_data.get('user_name'),
        )
        journey = serializer.save(
            owner=request.user,
            user_name=display_name,
        )

        return Response(
            JourneySerializer(journey).data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )

@api_view(['PATCH'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def journey_action(request, pk):

    try:
        journey = Journey.objects.get(
            pk=pk,
            owner=request.user
        )
    except Journey.DoesNotExist:
        return Response(
            {'detail': 'Journey not found.'},
            status=status.HTTP_404_NOT_FOUND
        )

    if journey.status not in (Journey.STATUS_ACTIVE, Journey.STATUS_ESCALATED):
        return Response(
            {'detail': 'This journey is no longer active.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    action = request.data.get('action')

    if action == 'safe':
        journey.status = Journey.STATUS_SAFE
        journey.checked_in_at = timezone.now()

    elif action == 'help':
        journey.status = Journey.STATUS_HELP_REQUESTED

    elif action == 'cancel':
        journey.status = Journey.STATUS_CANCELLED

    else:
        return Response(
            {'detail': 'Invalid action. Use safe, help, or cancel.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    journey.save()

    return Response(JourneySerializer(journey).data)

# --------------------------------
# USER REGISTRATION
# --------------------------------

@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def register_user(request):

    serializer = RegisterSerializer(data=request.data)

    if serializer.is_valid():
        user = serializer.save()
        token, created = Token.objects.get_or_create(
            user=user
        )

        return Response({
            'message': 'Account created successfully',
            'username': user.username,
            'token': token.key,
        }, status=status.HTTP_201_CREATED)

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )


# --------------------------------
# USER LOGIN
# --------------------------------

@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def login_user(request):

    username = request.data.get('username')
    password = request.data.get('password')

    user = authenticate(
        username=username,
        password=password
    )

    if user is None:
        return Response(
            {'error': 'Invalid username or password'},
            status=status.HTTP_401_UNAUTHORIZED
        )

    token, created = Token.objects.get_or_create(
        user=user
    )

    return Response({
        'message': 'Login successful',
        'username': user.username,
        'token': token.key,
    }, status=status.HTTP_200_OK)


# --------------------------------
# GUARDIAN INVITATIONS
# --------------------------------

def hash_invitation_code(code):
    return hashlib.sha256(
        code.encode()
    ).hexdigest()


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def create_guardian_invitation(request):

    code = secrets.token_urlsafe(8)

    GuardianInvitation.objects.create(
        user=request.user,
        code_hash=hash_invitation_code(code),
        expires_at=timezone.now() + timedelta(minutes=15),
    )

    return Response({
        'message': 'Guardian invitation created',
        'invitation_code': code,
        'expires_in_minutes': 15,
    }, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def join_as_guardian(request):

    code = request.data.get(
        'invitation_code',
        ''
    ).strip()

    if not code:
        return Response(
            {'error': 'Invitation code is required.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    invitation = GuardianInvitation.objects.filter(
        code_hash=hash_invitation_code(code),
        used_at__isnull=True,
        expires_at__gt=timezone.now(),
    ).first()

    if invitation is None:
        return Response(
            {'error': 'Invalid or expired invitation code.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    if invitation.user_id == request.user.id:
        return Response(
            {'error': 'You cannot join your own account as guardian.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    TrustedGuardian.objects.get_or_create(
        user=invitation.user,
        guardian=request.user,
    )

    invitation.used_at = timezone.now()
    invitation.save(update_fields=['used_at'])

    return Response({
        'message': 'Guardian connected successfully.',
        'owner': invitation.user.username,
        'guardian': request.user.username,
    }, status=status.HTTP_200_OK)

@api_view(['GET'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def guardian_dashboard(request):

    # Find accounts that have linked this logged-in guardian.
    links = TrustedGuardian.objects.filter(
        guardian=request.user
    ).select_related('user')
    linked_user_ids = [link.user_id for link in links]
    linked_usernames = [link.user.username for link in links]

    _escalate_overdue_journeys(linked_user_ids)

    alerts = SOSAlert.objects.filter(
        owner_id__in=linked_user_ids
    )[:50]

    journeys = Journey.objects.filter(
        owner_id__in=linked_user_ids
    )[:50]

    return Response({
        'linked_users': linked_usernames,
        'alerts': SOSAlertSerializer(
            alerts,
            many=True
        ).data,
        'journeys': JourneySerializer(
            journeys,
            many=True
        ).data,
    })


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def guardian_resolve_journey(request, pk):
    journey = Journey.objects.filter(id=pk).first()
    if not journey:
        return Response(
            {'error': 'Journey not found'},
            status=status.HTTP_404_NOT_FOUND
        )

    is_linked = TrustedGuardian.objects.filter(
        guardian=request.user,
        user_id=journey.owner_id
    ).exists()
    if not is_linked:
        return Response(
            {'error': 'You are not authorized to resolve this journey'},
            status=status.HTTP_403_FORBIDDEN
        )

    journey.status = Journey.STATUS_SAFE
    journey.checked_in_at = timezone.now()
    journey.save(update_fields=['status', 'checked_in_at'])
    return Response(JourneySerializer(journey).data)


@api_view(['POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def guardian_resolve_alert(request, pk):
    alert = SOSAlert.objects.filter(id=pk).first()

    if not alert:
        return Response(
            {'error': 'SOS alert not found'},
            status=status.HTTP_404_NOT_FOUND
        )

    is_linked = TrustedGuardian.objects.filter(
        guardian=request.user,
        user_id=alert.owner_id
    ).exists()

    if not is_linked:
        return Response(
            {'error': 'You are not authorized to resolve this alert'},
            status=status.HTTP_403_FORBIDDEN
        )

    alert.is_active = False
    alert.save(update_fields=['is_active'])

    return Response({'message': 'SOS alert resolved successfully'})

@api_view(['GET', 'POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def sos_list_create(request):

    if request.method == 'GET':
        alerts = SOSAlert.objects.filter(
            owner=request.user
        )[:20]

        serializer = SOSAlertSerializer(alerts, many=True)
        return Response(serializer.data)

    serializer = SOSAlertSerializer(data=request.data)

    if serializer.is_valid():
        display_name = _resolve_display_name(
            request.user,
            serializer.validated_data.get('user_name'),
        )
        alert = serializer.save(
            owner=request.user,
            user_name=display_name,
        )

        return Response(
            SOSAlertSerializer(alert).data,
            status=status.HTTP_201_CREATED
        )

    return Response(
        serializer.errors,
        status=status.HTTP_400_BAD_REQUEST
    )

# --------------------------------
# SILENT USER DEVICE REGISTRATION
# --------------------------------

@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def create_device_account(request):
    User = get_user_model()

    username = f"sos_device_{secrets.token_hex(8)}"
    password = secrets.token_urlsafe(32)

    user = User.objects.create_user(
        username=username,
        password=password
    )

    token, created = Token.objects.get_or_create(user=user)

    return Response({
        'message': 'Device account created successfully',
        'username': username,
        'token': token.key,
    }, status=status.HTTP_201_CREATED)


@api_view(['GET', 'POST'])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def sos_audio(request, pk):
    """Upload (owner) or download (owner or linked guardian) recorded SOS audio evidence."""
    alert = SOSAlert.objects.filter(pk=pk).first()
    if not alert:
        return Response({'detail': 'SOS alert not found.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'POST':
        if alert.owner_id != request.user.id:
            return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
        audio_file = request.FILES.get('audio')
        if not audio_file:
            return Response({'detail': 'No audio file uploaded.'}, status=status.HTTP_400_BAD_REQUEST)
        alert.audio_clip.save(f'sos_{alert.id}.webm', audio_file, save=False)
        alert.audio_status = request.data.get('audio_status') or 'Silent Mic Evidence Uploaded'
        alert.save(update_fields=['audio_clip', 'audio_status'])
        return Response(SOSAlertSerializer(alert).data, status=status.HTTP_200_OK)

    # GET: allow alert owner or linked guardian
    is_owner = alert.owner_id == request.user.id
    is_guardian = TrustedGuardian.objects.filter(
        guardian=request.user,
        user_id=alert.owner_id,
    ).exists()
    if not (is_owner or is_guardian):
        return Response({'detail': 'Forbidden.'}, status=status.HTTP_403_FORBIDDEN)
    if not alert.audio_clip:
        return Response({'detail': 'No audio uploaded yet.'}, status=status.HTTP_404_NOT_FOUND)

    return FileResponse(alert.audio_clip.open('rb'), content_type='audio/webm')