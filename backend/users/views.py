import os
import uuid
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import update_last_login
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.files.storage import default_storage
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Q
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import generics, status
from rest_framework.decorators import api_view, parser_classes, permission_classes, throttle_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .google_auth import GoogleTokenError, verify_google_access_token, verify_google_id_token
from .models import Department, ExpoPushToken, PushSubscription, WhatsAppOTP
from .permissions import IsSuperAdmin, IsSuperAdminOrDeptAdmin
from .push import get_vapid_keys, send_web_push_to_user
from .serializers import (
    AdminCreateSerializer,
    AdminRegisterSerializer,
    AdminUserManageSerializer,
    ChangePasswordSerializer,
    DepartmentSerializer,
    ProfileUpdateSerializer,
    StudentRegisterSerializer,
    UserMinSerializer,
    UserSerializer,
)

User = get_user_model()


class AuthRateThrottle(ScopedRateThrottle):
    scope = 'auth'


def _validate_portal_role(user, portal: str):
    """Ensure an account can only sign in through its designated portal."""
    if not portal:
        return None
    if portal not in ('student', 'admin'):
        return Response(
            {'detail': 'Invalid portal specified.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if portal == 'student' and user.role != User.Role.STUDENT:
        return Response(
            {
                'detail': (
                    'This is the Student Portal. Department and Admin accounts must sign in '
                    'through the Department Portal.'
                )
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    if portal == 'admin' and user.role == User.Role.STUDENT:
        return Response(
            {
                'detail': (
                    'This is the Department Portal. Student accounts must sign in '
                    'through the Student Portal.'
                )
            },
            status=status.HTTP_403_FORBIDDEN,
        )
    return None


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        if 'email' in attrs and isinstance(attrs['email'], str):
            attrs['email'] = attrs['email'].strip().lower()
        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        data['role'] = self.user.role
        return data


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    throttle_classes = [AuthRateThrottle]
    MAX_FAILED_ATTEMPTS = 5
    LOCKOUT_SECONDS = 15 * 60

    @staticmethod
    def _lockout_key(request, email: str) -> str:
        ip = (request.META.get('HTTP_X_FORWARDED_FOR') or '').split(',')[0].strip() or request.META.get('REMOTE_ADDR', 'unknown')
        return f'auth_fail:{email}:{ip}'

    def post(self, request, *args, **kwargs):
        portal = (request.data.get('portal') or '').strip().lower()
        if portal and portal not in ('student', 'admin'):
            return Response({'detail': 'Invalid portal specified.'}, status=status.HTTP_400_BAD_REQUEST)

        email = (request.data.get('email') or '').strip().lower()
        lock_key = self._lockout_key(request, email) if email else None
        if lock_key and (cache.get(lock_key) or 0) >= self.MAX_FAILED_ATTEMPTS:
            return Response(
                {'detail': 'Too many failed login attempts. Please try again in 15 minutes.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except Exception:
            if lock_key:
                attempts = (cache.get(lock_key) or 0) + 1
                cache.set(lock_key, attempts, timeout=self.LOCKOUT_SECONDS)
            raise

        user = serializer.user

        portal_err = _validate_portal_role(user, portal)
        if portal_err is not None:
            return portal_err

        if lock_key:
            cache.delete(lock_key)

        return Response(serializer.validated_data, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def student_register(request):
    serializer = StudentRegisterSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'message': 'Student account created successfully.',
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'user': UserSerializer(user).data,
                'role': user.role,
            },
            status=status.HTTP_201_CREATED,
        )
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def admin_register(request):
    serializer = AdminRegisterSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'message': 'Department staff account created successfully.',
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'user': UserSerializer(user).data,
                'role': user.role,
            },
            status=status.HTTP_201_CREATED,
        )
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([AllowAny])
def google_config(request):
    """Public config telling frontend whether Google Sign-In is enabled and its Client ID."""
    client_id = (getattr(settings, 'GOOGLE_CLIENT_ID', '') or '').strip()
    return Response({'enabled': bool(client_id), 'client_id': client_id}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def google_login(request):
    """
    Authenticate or register (student portal) via Google Gmail OAuth2 token
    and persist user + Google profile metadata in the database.
    """
    credential = request.data.get('credential')
    access_token = request.data.get('access_token')
    portal = (request.data.get('portal') or 'student').strip().lower()

    if not credential and not access_token:
        return Response(
            {'detail': 'Google credential or access_token is required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        info = (
            verify_google_id_token(credential)
            if credential
            else verify_google_access_token(access_token)
        )
    except GoogleTokenError as exc:
        msg = str(exc)
        code = status.HTTP_503_SERVICE_UNAVAILABLE if 'not configured' in msg.lower() else status.HTTP_400_BAD_REQUEST
        return Response({'detail': msg}, status=code)

    email = info['email']
    google_id = info['google_id']

    allowed_domains = getattr(settings, 'GOOGLE_ALLOWED_DOMAINS', []) or []
    if allowed_domains:
        domain = email.split('@')[-1].lower()
        if domain not in [d.lower() for d in allowed_domains]:
            return Response(
                {'detail': f'Email domain @{domain} is not permitted for this portal.'},
                status=status.HTTP_403_FORBIDDEN,
            )

    user = (
        User.objects.select_related('department').filter(google_id=google_id).first()
        or User.objects.select_related('department').filter(email__iexact=email).first()
    )

    if portal not in ('student', 'admin'):
        return Response({'detail': 'Invalid portal specified.'}, status=status.HTTP_400_BAD_REQUEST)

    is_new_user = False
    if not user:
        if portal == 'admin':
            return Response(
                {
                    'detail': (
                        'No authorized department staff account exists for this Google email. '
                        'Please sign up with your staff code or contact your Super Admin.'
                    ),
                    'requires_signup': True,
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        with transaction.atomic():
            user = User.objects.create_user(
                email=email,
                full_name=(info.get('full_name') or email.split('@')[0]).strip()[:255],
                role=User.Role.STUDENT,
                auth_provider=User.AuthProvider.GOOGLE,
                google_id=google_id,
                avatar_url=info.get('avatar_url') or '',
                is_email_verified=True,
            )
            is_new_user = True

    portal_err = _validate_portal_role(user, portal)
    if portal_err is not None:
        return portal_err

    if not user.is_active:
        return Response(
            {'detail': 'Your account has been deactivated. Contact an administrator.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    with transaction.atomic():
        updated_fields = []
        if not user.google_id:
            # Password protection: old/existing password-protected accounts must verify their password before Google access
            if user.has_usable_password():
                supplied_pw = request.data.get('password') or ''
                if not supplied_pw or not user.check_password(supplied_pw):
                    return Response(
                        {
                            'requires_password': True,
                            'email': user.email,
                            'detail': (
                                'An account already exists for this email. '
                                'Enter your account password to continue with Google Sign-In.'
                            ),
                        },
                        status=status.HTTP_403_FORBIDDEN,
                    )
            user.google_id = google_id
            updated_fields.append('google_id')
        elif user.google_id != google_id:
            return Response(
                {'detail': 'This email is linked to a different Google account.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        if info['avatar_url'] and not user.avatar_data and user.avatar_url != info['avatar_url']:
            user.avatar_url = info['avatar_url']
            updated_fields.append('avatar_url')
        if not user.full_name and info['full_name']:
            user.full_name = info['full_name']
            updated_fields.append('full_name')
        if not user.is_email_verified:
            user.is_email_verified = True
            updated_fields.append('is_email_verified')
        if updated_fields:
            user.save(update_fields=updated_fields)

    update_last_login(None, user)
    refresh = RefreshToken.for_user(user)
    return Response(
        {
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': UserSerializer(user).data,
            'role': user.role,
            'is_new_user': is_new_user,
        },
        status=status.HTTP_201_CREATED if is_new_user else status.HTTP_200_OK,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def logout_view(request):
    """Blacklist refresh token on logout."""
    refresh_token = request.data.get('refresh')
    if refresh_token:
        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
        except Exception:
            pass
    return Response({'detail': 'Logged out successfully.'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me(request):
    return Response(UserSerializer(request.user).data)


@api_view(['PUT', 'PATCH'])
@permission_classes([IsAuthenticated])
def me_update(request):
    serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response(UserSerializer(request.user).data)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def me_avatar(request):
    """Upload and persist a profile picture in the database so it stays across logins and restarts."""
    import base64
    import io
    from PIL import Image, ImageOps

    file_obj = request.FILES.get('avatar')
    if not file_obj:
        return Response({'detail': 'Please select an image file.'}, status=status.HTTP_400_BAD_REQUEST)
    if file_obj.size > 5 * 1024 * 1024:
        return Response({'detail': 'Image must be smaller than 5 MB.'}, status=status.HTTP_400_BAD_REQUEST)
    ext = os.path.splitext(file_obj.name or '')[1].lower()
    if ext not in ('.jpg', '.jpeg', '.png', '.webp', '.gif'):
        return Response({'detail': 'Supported formats: JPG, PNG, WEBP, GIF.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        img = Image.open(file_obj)
        img = ImageOps.exif_transpose(img)
        if img.mode not in ('RGB', 'RGBA'):
            img = img.convert('RGB')
        elif img.mode == 'RGBA':
            bg = Image.new('RGB', img.size, (255, 255, 255))
            bg.paste(img, mask=img.split()[3])
            img = bg
        img.thumbnail((256, 256), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format='JPEG', quality=85, optimize=True)
        b64 = base64.b64encode(buf.getvalue()).decode('ascii')
        request.user.avatar_data = f"data:image/jpeg;base64,{b64}"
        request.user.save(update_fields=['avatar_data'])
    except Exception:
        return Response({'detail': 'Could not process the uploaded image.'}, status=status.HTTP_400_BAD_REQUEST)

    return Response(UserSerializer(request.user).data, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@throttle_classes([AuthRateThrottle])
def change_password(request):
    serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
    if serializer.is_valid():
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save()
        return Response({'detail': 'Password updated successfully.'}, status=status.HTTP_200_OK)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def me_delete(request):
    """Permanently delete the currently authenticated user's account after verification."""
    user = request.user
    if user.role == User.Role.SUPER_ADMIN:
        other_super = User.objects.filter(
            role=User.Role.SUPER_ADMIN, is_active=True
        ).exclude(pk=user.pk).exists()
        if not other_super:
            return Response(
                {'detail': 'Cannot delete the last active Super Admin account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

    if user.has_usable_password():
        password = request.data.get('password') or ''
        if not password or not user.check_password(password):
            return Response(
                {'detail': 'Please enter your current password to confirm account deletion.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
    else:
        confirm = (request.data.get('confirmation') or '').strip().upper()
        if confirm != 'DELETE':
            return Response(
                {'detail': 'Type DELETE to confirm permanent account deletion.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

    refresh_token = request.data.get('refresh')
    if refresh_token:
        try:
            RefreshToken(refresh_token).blacklist()
        except Exception:
            pass

    with transaction.atomic():
        user.delete()

    return Response({'detail': 'Your account has been permanently deleted.'}, status=status.HTTP_200_OK)


class DepartmentListCreate(generics.ListCreateAPIView):
    serializer_class = DepartmentSerializer

    def get_queryset(self):
        user = self.request.user
        include_inactive = self.request.query_params.get('include_inactive') == '1'
        if include_inactive and user.is_authenticated and user.role == 'super_admin':
            return Department.objects.all()
        return Department.objects.filter(active=True)

    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        return [IsSuperAdmin()]

    def list(self, request, *args, **kwargs):
        user = request.user
        include_inactive = request.query_params.get('include_inactive') == '1'
        if include_inactive and user.is_authenticated and user.role == 'super_admin':
            return super().list(request, *args, **kwargs)

        cache_key = 'departments:active:v1'
        data = cache.get(cache_key)
        if data is None:
            serializer = self.get_serializer(self.get_queryset(), many=True)
            data = serializer.data
            cache.set(cache_key, data, timeout=300)
        response = Response(data)
        response['Cache-Control'] = 'public, max-age=120, s-maxage=300'
        return response

    def perform_create(self, serializer):
        serializer.save()
        cache.delete('departments:active:v1')


class DepartmentDetail(generics.RetrieveUpdateDestroyAPIView):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsSuperAdminOrDeptAdmin()]
        return [IsSuperAdmin()]

    def perform_update(self, serializer):
        serializer.save()
        cache.delete('departments:active:v1')

    def perform_destroy(self, instance):
        instance.delete()
        cache.delete('departments:active:v1')


class UserList(generics.ListAPIView):
    serializer_class = UserMinSerializer
    permission_classes = [IsSuperAdminOrDeptAdmin]

    def get_queryset(self):
        user = self.request.user
        qs = User.objects.select_related('department').all()

        # Scope dept_admin strictly to admins/users within their own department
        if user.role == 'dept_admin':
            if user.department_id:
                qs = qs.filter(
                    Q(department_id=user.department_id)
                    | Q(role='super_admin')
                )
            else:
                qs = qs.filter(pk=user.pk)

        role = self.request.query_params.get('role')
        dept = self.request.query_params.get('department')
        active_param = self.request.query_params.get('is_active')
        search = self.request.query_params.get('search')

        if role:
            qs = qs.filter(role=role)
        if dept:
            qs = qs.filter(department_id=dept)
        if active_param in ('true', 'false'):
            qs = qs.filter(is_active=(active_param == 'true'))
        if search:
            qs = qs.filter(Q(full_name__icontains=search) | Q(email__icontains=search))
        return qs.order_by('-date_joined')


class UserDetail(generics.RetrieveUpdateDestroyAPIView):
    queryset = User.objects.select_related('department').all()
    serializer_class = AdminUserManageSerializer
    permission_classes = [IsSuperAdmin]

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.pk == request.user.pk:
            if request.data.get('is_active') is False:
                return Response(
                    {'detail': 'You cannot deactivate your own Super Admin account.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if request.data.get('role') and request.data.get('role') != 'super_admin':
                return Response(
                    {'detail': 'You cannot demote your own Super Admin account.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        if instance.role == User.Role.SUPER_ADMIN:
            pass
        cache.delete('movements:faculty_options:v1')
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.pk == request.user.pk:
            return Response(
                {'detail': 'You cannot delete your own account from user management.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if instance.role == User.Role.SUPER_ADMIN:
            other_super = User.objects.filter(
                role=User.Role.SUPER_ADMIN, is_active=True
            ).exclude(pk=instance.pk).exists()
            if not other_super:
                return Response(
                    {'detail': 'Cannot remove the last active Super Admin.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        if request.query_params.get('hard') == 'true':
            with transaction.atomic():
                instance.delete()
            return Response({'detail': 'User account permanently deleted.'}, status=status.HTTP_200_OK)

        # Default: soft-deactivate to preserve historical references
        instance.is_active = False
        instance.save(update_fields=['is_active'])
        cache.delete('movements:faculty_options:v1')
        return Response({'detail': 'User deactivated.'}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsSuperAdmin])
def admin_create(request):
    serializer = AdminCreateSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        cache.delete('movements:faculty_options:v1')
        return Response(
            {'message': 'Admin created successfully.', 'user': UserMinSerializer(user).data},
            status=status.HTTP_201_CREATED,
        )
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def forgot_password(request):
    email = (request.data.get('email') or '').strip().lower()
    if not email:
        return Response(
            {'email': ['This field is required.']},
            status=status.HTTP_400_BAD_REQUEST,
        )
    generic_msg = 'If an active account exists with this email, a password reset link has been sent.'
    user = User.objects.filter(email__iexact=email, is_active=True).first()
    if not user:
        return Response({'detail': generic_msg}, status=status.HTTP_200_OK)

    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    reset_url = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"

    try:
        send_mail(
            subject='KRMU CPMS — Password Reset Request',
            message=(
                f"Hello {user.full_name},\n\n"
                f"Use the link below to reset your password:\n{reset_url}\n\n"
                f"If you did not request this, you can safely ignore this email."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
    except Exception:
        pass

    payload = {'detail': generic_msg}
    if settings.DEBUG and getattr(settings, 'EXPOSE_RESET_LINK_IN_DEV', False):
        payload['reset_link'] = reset_url
    return Response(payload, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def reset_password(request):
    uid = request.data.get('uid')
    token = request.data.get('token')
    new_password = request.data.get('new_password')

    if not uid or not token or not new_password:
        return Response(
            {'detail': 'uid, token, and new_password are required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        uid_int = int(force_str(urlsafe_base64_decode(uid)))
        user = User.objects.get(pk=uid_int, is_active=True)
    except (TypeError, ValueError, User.DoesNotExist):
        return Response({'detail': 'Invalid or expired link.'}, status=status.HTTP_400_BAD_REQUEST)

    if not default_token_generator.check_token(user, token):
        return Response({'detail': 'Invalid or expired link.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        validate_password(new_password, user=user)
    except DjangoValidationError as exc:
        return Response({'new_password': list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

    user.set_password(new_password)
    user.save()
    return Response({'detail': 'Password has been reset successfully.'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([AllowAny])
def push_vapid_key(request):
    """Return the public VAPID key for Web Push subscription."""
    pub_key, _ = get_vapid_keys()
    return Response({'public_key': pub_key}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def push_subscribe(request):
    """Save or update a Web Push subscription for the authenticated user."""
    endpoint = (request.data.get('endpoint') or '').strip()
    p256dh = (request.data.get('p256dh') or '').strip()
    auth = (request.data.get('auth') or '').strip()
    if not endpoint or not p256dh or not auth:
        return Response(
            {'detail': 'endpoint, p256dh, and auth are required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    PushSubscription.objects.update_or_create(
        endpoint=endpoint,
        defaults={
            'user': request.user,
            'p256dh': p256dh,
            'auth': auth,
        },
    )
    return Response({'status': 'subscribed'}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def push_unsubscribe(request):
    """Remove a Web Push subscription for the authenticated user."""
    endpoint = (request.data.get('endpoint') or '').strip()
    if endpoint:
        PushSubscription.objects.filter(user=request.user, endpoint=endpoint).delete()
    return Response({'status': 'unsubscribed'}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def push_test(request):
    """Send a test Web Push notification to the current user's subscribed devices."""
    send_web_push_to_user(
        request.user.id,
        title='CPMS Push Active',
        body='Background notifications are working even when the app is closed!',
        url='/student/todos' if request.user.role == User.Role.STUDENT else '/admin',
        tag='cpms-push-test',
    )
    return Response({'status': 'sent'}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def expo_push_register(request):
    """Register or update a native Android/iOS Expo Push token for the authenticated user."""
    token = (request.data.get('token') or '').strip()
    platform = (request.data.get('platform') or '').strip()[:20]
    if not token or not token.startswith(('ExponentPushToken[', 'ExpoPushToken[')):
        return Response({'detail': 'Valid Expo push token is required.'}, status=status.HTTP_400_BAD_REQUEST)
    ExpoPushToken.objects.update_or_create(
        token=token,
        defaults={'user': request.user, 'platform': platform},
    )
    return Response({'status': 'registered'}, status=status.HTTP_200_OK)


def _normalize_whatsapp_phone(raw: str) -> str:
    digits = ''.join(ch for ch in str(raw or '') if ch.isdigit())
    if len(digits) == 10:
        digits = f"91{digits}"
    if len(digits) < 10 or len(digits) > 15:
        return ''
    return f"+{digits}"


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def whatsapp_send_otp(request):
    """Send a 6-digit OTP via Meta WhatsApp Cloud API."""
    import secrets
    from datetime import timedelta
    import requests as http_requests
    from django.contrib.auth.hashers import make_password
    from django.utils import timezone

    phone = _normalize_whatsapp_phone(request.data.get('phone_number') or '')
    portal = (request.data.get('portal') or 'student').strip().lower()
    if not phone:
        return Response({'detail': 'Enter a valid 10-digit mobile number (e.g. 9897762440).'}, status=status.HTTP_400_BAD_REQUEST)
    if portal not in ('student', 'admin'):
        return Response({'detail': 'Invalid portal specified.'}, status=status.HTTP_400_BAD_REQUEST)

    existing_user = User.objects.filter(phone_number=phone).first()
    if portal == 'admin' and not existing_user:
        return Response(
            {'detail': 'No authorized staff account is linked to this WhatsApp number.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    if existing_user:
        portal_err = _validate_portal_role(existing_user, portal)
        if portal_err is not None:
            return portal_err

    if not settings.WHATSAPP_PHONE_NUMBER_ID or not settings.WHATSAPP_ACCESS_TOKEN:
        return Response(
            {'detail': 'WhatsApp Cloud API is not configured on the server yet.'},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    code = f"{secrets.randbelow(900000) + 100000}"
    WhatsAppOTP.objects.filter(phone_number=phone, is_used=False).update(is_used=True)
    WhatsAppOTP.objects.create(
        user=existing_user,
        phone_number=phone,
        code_hash=make_password(code),
        expires_at=timezone.now() + timedelta(minutes=10),
    )

    api_url = f"https://graph.facebook.com/{settings.WHATSAPP_API_VERSION}/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    try:
        resp = http_requests.post(
            api_url,
            headers={
                'Authorization': f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}",
                'Content-Type': 'application/json',
            },
            json={
                'messaging_product': 'whatsapp',
                'to': phone.lstrip('+'),
                'type': 'text',
                'text': {
                    'body': f"Your KRMU CPMS verification OTP is: *{code}*\nValid for 10 minutes. Do not share this code.",
                },
            },
            timeout=12,
        )
        if resp.status_code >= 400:
            err_data = resp.json().get('error', {}) if resp.content else {}
            err_code = err_data.get('code')
            if err_code == 131047:
                return Response(
                    {'detail': 'Send "Hi" once on WhatsApp to +1 555 640 7021 to activate the 24h test window, then tap Send OTP again.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            return Response(
                {'detail': err_data.get('message') or 'Failed to send WhatsApp OTP.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )
    except Exception:
        return Response({'detail': 'Could not reach Meta WhatsApp Cloud API.'}, status=status.HTTP_502_BAD_GATEWAY)

    return Response({'detail': f'OTP sent to {phone} on WhatsApp!', 'phone_number': phone}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def whatsapp_verify_otp(request):
    """Verify a 6-digit WhatsApp OTP and issue JWT tokens."""
    from django.contrib.auth.hashers import check_password
    from django.utils import timezone

    phone = _normalize_whatsapp_phone(request.data.get('phone_number') or '')
    otp_code = (request.data.get('otp') or '').strip()
    portal = (request.data.get('portal') or 'student').strip().lower()
    full_name = (request.data.get('full_name') or '').strip()

    if not phone or len(otp_code) != 6 or not otp_code.isdigit():
        return Response({'detail': 'Enter your phone number and 6-digit OTP.'}, status=status.HTTP_400_BAD_REQUEST)

    record = WhatsAppOTP.objects.filter(phone_number=phone, is_used=False).first()
    if not record or record.expires_at < timezone.now():
        return Response({'detail': 'OTP expired or invalid. Please request a new code.'}, status=status.HTTP_400_BAD_REQUEST)

    if record.attempts >= 5:
        record.is_used = True
        record.save(update_fields=['is_used'])
        return Response({'detail': 'Too many wrong attempts. Request a new OTP.'}, status=status.HTTP_429_TOO_MANY_REQUESTS)

    if not check_password(otp_code, record.code_hash):
        record.attempts += 1
        record.save(update_fields=['attempts'])
        return Response({'detail': 'Incorrect OTP. Try again.'}, status=status.HTTP_400_BAD_REQUEST)

    record.is_used = True
    record.save(update_fields=['is_used'])

    user = User.objects.select_related('department').filter(phone_number=phone).first()
    is_new_user = False
    if not user:
        if portal == 'admin':
            return Response({'detail': 'No staff account linked to this number.'}, status=status.HTTP_403_FORBIDDEN)
        digits = phone.lstrip('+')
        with transaction.atomic():
            user = User.objects.create_user(
                email=f"wa_{digits}@krmu.local",
                phone_number=phone,
                full_name=full_name or f"Student {digits[-4:]}",
                role=User.Role.STUDENT,
                is_email_verified=True,
            )
            is_new_user = True

    portal_err = _validate_portal_role(user, portal)
    if portal_err is not None:
        return portal_err

    if not user.is_active:
        return Response({'detail': 'Account is deactivated.'}, status=status.HTTP_403_FORBIDDEN)

    update_last_login(None, user)
    refresh = RefreshToken.for_user(user)
    return Response(
        {
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': UserSerializer(user).data,
            'role': user.role,
            'is_new_user': is_new_user,
        },
        status=status.HTTP_201_CREATED if is_new_user else status.HTTP_200_OK,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def email_send_otp(request):
    """Send a 6-digit passwordless login OTP via configured Email/Gmail provider."""
    from .email_service import issue_email_otp
    from .models import EmailOTP

    email = (request.data.get('email') or '').strip().lower()
    portal = (request.data.get('portal') or 'student').strip().lower()
    if not email or '@' not in email:
        return Response({'detail': 'Enter a valid email address.'}, status=status.HTTP_400_BAD_REQUEST)
    if portal not in ('student', 'admin'):
        return Response({'detail': 'Invalid portal specified.'}, status=status.HTTP_400_BAD_REQUEST)

    existing_user = User.objects.filter(email__iexact=email).first()
    if portal == 'admin' and not existing_user:
        return Response({'detail': 'No authorized staff account exists for this email.'}, status=status.HTTP_403_FORBIDDEN)
    if existing_user:
        portal_err = _validate_portal_role(existing_user, portal)
        if portal_err is not None:
            return portal_err

    sent_ok, provider_or_reason, retry_after = issue_email_otp(
        user=existing_user, email=email, purpose=EmailOTP.Purpose.LOGIN_2FA, enforce_cooldown=True
    )
    if not sent_ok:
        if provider_or_reason == 'cooldown':
            return Response(
                {'detail': f'Please wait {retry_after}s before requesting another OTP.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        return Response({'detail': 'Email delivery failed. Check email provider configuration.'}, status=status.HTTP_502_BAD_GATEWAY)
    return Response({'detail': f'OTP sent to {email}!', 'email': email, 'provider': provider_or_reason}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def email_verify_otp(request):
    """Verify a 6-digit Email/Gmail OTP and issue JWT tokens."""
    from .email_service import verify_email_otp
    from .models import EmailOTP

    email = (request.data.get('email') or '').strip().lower()
    otp_code = (request.data.get('otp') or '').strip()
    portal = (request.data.get('portal') or 'student').strip().lower()
    full_name = (request.data.get('full_name') or '').strip()

    if not email or len(otp_code) != 6 or not otp_code.isdigit():
        return Response({'detail': 'Enter your email and 6-digit OTP.'}, status=status.HTTP_400_BAD_REQUEST)

    ok, msg, _ = verify_email_otp(email=email, purpose=EmailOTP.Purpose.LOGIN_2FA, otp=otp_code, consume=True)
    if not ok:
        return Response({'detail': msg}, status=status.HTTP_400_BAD_REQUEST)

    user = User.objects.select_related('department').filter(email__iexact=email).first()
    is_new_user = False
    if not user:
        if portal == 'admin':
            return Response({'detail': 'No staff account exists for this email.'}, status=status.HTTP_403_FORBIDDEN)
        with transaction.atomic():
            user = User.objects.create_user(
                email=email,
                full_name=full_name or email.split('@')[0],
                role=User.Role.STUDENT,
                is_email_verified=True,
            )
            is_new_user = True

    portal_err = _validate_portal_role(user, portal)
    if portal_err is not None:
        return portal_err

    if not user.is_active:
        return Response({'detail': 'Account is deactivated.'}, status=status.HTTP_403_FORBIDDEN)

    update_last_login(None, user)
    refresh = RefreshToken.for_user(user)
    return Response(
        {
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': UserSerializer(user).data,
            'role': user.role,
            'is_new_user': is_new_user,
        },
        status=status.HTTP_201_CREATED if is_new_user else status.HTTP_200_OK,
    )
