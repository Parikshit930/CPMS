from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import update_last_login
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import generics, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .email_service import issue_email_otp, verify_email_otp
from .google_auth import GoogleTokenError, verify_google_access_token, verify_google_id_token
from .models import Department, EmailOTP
from .permissions import IsSuperAdmin, IsSuperAdminOrDeptAdmin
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

    def post(self, request, *args, **kwargs):
        portal = (request.data.get('portal') or '').strip().lower()
        if portal and portal not in ('student', 'admin'):
            return Response({'detail': 'Invalid portal specified.'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.user

        portal_err = _validate_portal_role(user, portal)
        if portal_err is not None:
            return portal_err

        # Every login (new and old) requires a 6-digit email OTP
        purpose = EmailOTP.Purpose.SIGNUP if not user.is_email_verified else EmailOTP.Purpose.LOGIN_2FA
        sent_ok, provider, _ = issue_email_otp(
            user, user.email, purpose, enforce_cooldown=False
        )
        if not sent_ok:
            msg = (
                'No email provider is configured on the server (set BREVO_API_KEY + DEFAULT_FROM_EMAIL, or GMAIL_WEBHOOK_URL).'
                if provider == 'none'
                else f'Verification OTP email failed ({provider}).'
            )
            return Response({'detail': msg}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        if not user.is_email_verified:
            return Response(
                {
                    'detail': 'Your email is not verified yet. Enter the 6-digit OTP sent to your inbox.',
                    'requires_otp': True,
                    'purpose': EmailOTP.Purpose.SIGNUP,
                    'email': user.email,
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(
            {
                'detail': 'Enter the 6-digit verification OTP sent to your email.',
                'requires_otp': True,
                'purpose': EmailOTP.Purpose.LOGIN_2FA,
                'email': user.email,
            },
            status=status.HTTP_200_OK,
        )


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def request_login_otp(request):
    """Passwordless login option: send a 6-digit login OTP to an existing registered user."""
    email = (request.data.get('email') or '').strip().lower()
    portal = (request.data.get('portal') or '').strip().lower()

    if not email:
        return Response({'detail': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)
    if portal and portal not in ('student', 'admin'):
        return Response({'detail': 'Invalid portal specified.'}, status=status.HTTP_400_BAD_REQUEST)

    user = User.objects.filter(email__iexact=email).first()
    if not user:
        return Response(
            {
                'detail': 'No registered account found for this email. Please sign up first.',
                'requires_signup': True,
            },
            status=status.HTTP_404_NOT_FOUND,
        )
    if not user.is_active:
        return Response(
            {'detail': 'Your account has been deactivated. Contact an administrator.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    portal_err = _validate_portal_role(user, portal)
    if portal_err is not None:
        return portal_err

    purpose = EmailOTP.Purpose.SIGNUP if not user.is_email_verified else EmailOTP.Purpose.LOGIN_2FA
    sent_ok, reason, wait = issue_email_otp(user, user.email, purpose, enforce_cooldown=True)
    if not sent_ok and reason == 'cooldown':
        return Response(
            {'detail': f'Please wait {wait} seconds before requesting another OTP.'},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    if not sent_ok:
        return Response(
            {'detail': 'Failed to send login OTP email. Check server email configuration.'},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    return Response(
        {
            'detail': 'Enter the 6-digit login OTP sent to your email.',
            'requires_otp': True,
            'purpose': purpose,
            'email': user.email,
        },
        status=status.HTTP_200_OK,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def student_register(request):
    serializer = StudentRegisterSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
        sent_ok, provider, _ = issue_email_otp(user, user.email, EmailOTP.Purpose.SIGNUP)
        return Response(
            {
                'message': (
                    'Account created! Enter the 6-digit verification OTP sent to your email.'
                    if sent_ok
                    else 'Account created, but email delivery failed. Check email configuration.'
                ),
                'requires_otp': True,
                'purpose': EmailOTP.Purpose.SIGNUP,
                'email': user.email,
                'email_sent': sent_ok,
                'user': UserSerializer(user).data,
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
        sent_ok, _, _ = issue_email_otp(user, user.email, EmailOTP.Purpose.SIGNUP)
        return Response(
            {
                'message': (
                    'Staff account created! Enter the 6-digit verification OTP sent to your email.'
                    if sent_ok
                    else 'Staff account created, but email delivery failed. Check email configuration.'
                ),
                'requires_otp': True,
                'purpose': EmailOTP.Purpose.SIGNUP,
                'email': user.email,
                'email_sent': sent_ok,
                'user': UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def verify_otp_view(request):
    """Verify a 6-digit email OTP for signup verification or 2FA login and issue JWT tokens."""
    email = (request.data.get('email') or '').strip().lower()
    otp = (request.data.get('otp') or '').strip()
    purpose = (request.data.get('purpose') or EmailOTP.Purpose.SIGNUP).strip()
    portal = (request.data.get('portal') or '').strip().lower()

    if purpose not in (EmailOTP.Purpose.SIGNUP, EmailOTP.Purpose.LOGIN_2FA):
        return Response({'detail': 'Invalid OTP purpose.'}, status=status.HTTP_400_BAD_REQUEST)

    user = User.objects.filter(email__iexact=email).first()
    if not user:
        return Response({'detail': 'Invalid email or verification code.'}, status=status.HTTP_400_BAD_REQUEST)

    if not user.is_active:
        return Response({'detail': 'Your account has been deactivated.'}, status=status.HTTP_403_FORBIDDEN)

    portal_err = _validate_portal_role(user, portal)
    if portal_err is not None:
        return portal_err

    ok, err_msg, _ = verify_email_otp(email, purpose, otp, consume=True)
    if not ok:
        return Response({'detail': err_msg}, status=status.HTTP_400_BAD_REQUEST)

    if purpose == EmailOTP.Purpose.SIGNUP and not user.is_email_verified:
        user.is_email_verified = True
        user.save(update_fields=['is_email_verified'])

    update_last_login(None, user)
    refresh = RefreshToken.for_user(user)
    return Response(
        {
            'message': 'Verification successful.',
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': UserSerializer(user).data,
            'role': user.role,
        },
        status=status.HTTP_200_OK,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def resend_otp_view(request):
    """Resend a 6-digit email OTP with a 45-second cooldown."""
    email = (request.data.get('email') or '').strip().lower()
    purpose = (request.data.get('purpose') or EmailOTP.Purpose.SIGNUP).strip()

    if not email:
        return Response({'detail': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)
    if purpose not in (EmailOTP.Purpose.SIGNUP, EmailOTP.Purpose.LOGIN_2FA, EmailOTP.Purpose.PASSWORD_RESET):
        return Response({'detail': 'Invalid OTP purpose.'}, status=status.HTTP_400_BAD_REQUEST)

    user = User.objects.filter(email__iexact=email, is_active=True).first()
    if not user:
        return Response(
            {'detail': 'If an active account exists, a verification code has been sent.'},
            status=status.HTTP_200_OK,
        )

    sent_ok, reason, wait = issue_email_otp(user, user.email, purpose, enforce_cooldown=True)
    if not sent_ok and reason == 'cooldown':
        return Response(
            {'detail': f'Please wait {wait} seconds before requesting another OTP.'},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    if not sent_ok:
        return Response(
            {'detail': 'Failed to send verification email. Check server email configuration.'},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response({'detail': 'A new 6-digit verification OTP has been sent to your email.'}, status=status.HTTP_200_OK)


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
        User.objects.filter(google_id=google_id).first()
        or User.objects.filter(email__iexact=email).first()
    )

    if portal not in ('student', 'admin'):
        return Response({'detail': 'Invalid portal specified.'}, status=status.HTTP_400_BAD_REQUEST)

    if not user:
        detail = (
            'No authorized department staff account exists for this Google email. '
            'Please sign up with your staff code or contact your Super Admin.'
            if portal == 'admin'
            else 'No registered account found for this email. Please sign up first with a password and email OTP.'
        )
        return Response(
            {'detail': detail, 'requires_signup': True},
            status=status.HTTP_403_FORBIDDEN,
        )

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
        if info['avatar_url'] and user.avatar_url != info['avatar_url']:
            user.avatar_url = info['avatar_url']
            updated_fields.append('avatar_url')
        if not user.full_name and info['full_name']:
            user.full_name = info['full_name']
            updated_fields.append('full_name')
        if updated_fields:
            user.save(update_fields=updated_fields)

    # Every Google login also requires a 6-digit email OTP
    purpose = EmailOTP.Purpose.SIGNUP if not user.is_email_verified else EmailOTP.Purpose.LOGIN_2FA
    sent_ok, provider, _ = issue_email_otp(user, user.email, purpose)
    if not sent_ok:
        msg = (
            'No email provider is configured on the server (set BREVO_API_KEY + DEFAULT_FROM_EMAIL, or GMAIL_WEBHOOK_URL).'
            if provider == 'none'
            else f'Verification OTP email failed ({provider}).'
        )
        return Response({'detail': msg}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    return Response(
        {
            'detail': 'Enter the 6-digit verification OTP sent to your email to finish signing in.',
            'requires_otp': True,
            'purpose': purpose,
            'email': user.email,
        },
        status=status.HTTP_200_OK,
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
def change_password(request):
    serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
    if serializer.is_valid():
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save()
        return Response({'detail': 'Password updated successfully.'}, status=status.HTTP_200_OK)
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def toggle_two_factor(request):
    """Enable or disable email OTP 2FA on the authenticated user's account."""
    user = request.user
    enable = bool(request.data.get('enabled'))
    if user.has_usable_password():
        password = request.data.get('password') or ''
        if not password or not user.check_password(password):
            return Response(
                {'detail': 'Enter your current password to change 2FA settings.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
    user.two_factor_enabled = enable
    user.save(update_fields=['two_factor_enabled'])
    return Response(
        {
            'detail': f"Two-factor email OTP {'enabled' if enable else 'disabled'}.",
            'user': UserSerializer(user).data,
        },
        status=status.HTTP_200_OK,
    )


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


class DepartmentDetail(generics.RetrieveUpdateDestroyAPIView):
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer

    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsSuperAdminOrDeptAdmin()]
        return [IsSuperAdmin()]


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
        return Response({'detail': 'User deactivated.'}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsSuperAdmin])
def admin_create(request):
    serializer = AdminCreateSerializer(data=request.data)
    if serializer.is_valid():
        user = serializer.save()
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
    generic_msg = 'If an active account exists with this email, a 6-digit reset OTP has been sent.'
    user = User.objects.filter(email__iexact=email, is_active=True).first()
    if not user:
        return Response({'detail': generic_msg}, status=status.HTTP_200_OK)

    issue_email_otp(user, user.email, EmailOTP.Purpose.PASSWORD_RESET)
    return Response({'detail': generic_msg}, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([AuthRateThrottle])
def reset_password(request):
    email = (request.data.get('email') or '').strip().lower()
    otp = (request.data.get('otp') or '').strip()
    uid = request.data.get('uid')
    token = request.data.get('token')
    new_password = request.data.get('new_password')

    if not new_password:
        return Response({'detail': 'new_password is required.'}, status=status.HTTP_400_BAD_REQUEST)

    user = None
    if email and otp:
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if not user:
            return Response({'detail': 'Invalid or expired OTP code.'}, status=status.HTTP_400_BAD_REQUEST)
        ok, err_msg, _ = verify_email_otp(email, EmailOTP.Purpose.PASSWORD_RESET, otp, consume=True)
        if not ok:
            return Response({'detail': err_msg}, status=status.HTTP_400_BAD_REQUEST)
    elif uid and token:
        try:
            uid_int = int(force_str(urlsafe_base64_decode(uid)))
            user = User.objects.get(pk=uid_int, is_active=True)
        except (TypeError, ValueError, User.DoesNotExist):
            return Response({'detail': 'Invalid or expired link.'}, status=status.HTTP_400_BAD_REQUEST)
        if not default_token_generator.check_token(user, token):
            return Response({'detail': 'Invalid or expired link.'}, status=status.HTTP_400_BAD_REQUEST)
    else:
        return Response(
            {'detail': 'Provide email + otp (or uid + token) along with new_password.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        validate_password(new_password, user=user)
    except DjangoValidationError as exc:
        return Response({'new_password': list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

    user.set_password(new_password)
    if not user.is_email_verified:
        user.is_email_verified = True
        user.save()
    else:
        user.save()
    return Response({'detail': 'Password has been reset successfully.'}, status=status.HTTP_200_OK)
