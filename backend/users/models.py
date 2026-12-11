from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models


class Department(models.Model):
    """Department for organizing complaints and admins."""
    name = models.CharField(max_length=200)
    SLA_days = models.PositiveIntegerField(default=7, help_text='SLA in days for resolution')
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Users must have an email address')
        email = self.normalize_email(email).strip().lower()
        user = self.model(email=email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('role', User.Role.SUPER_ADMIN)
        extra_fields.setdefault('is_email_verified', True)
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    class Role(models.TextChoices):
        STUDENT = 'student', 'Student'
        DEPT_ADMIN = 'dept_admin', 'Department Admin'
        SUPER_ADMIN = 'super_admin', 'Super Admin'

    class AuthProvider(models.TextChoices):
        EMAIL = 'email', 'Email'
        GOOGLE = 'google', 'Google'

    email = models.EmailField(unique=True)
    phone_number = models.CharField(max_length=20, unique=True, null=True, blank=True)
    full_name = models.CharField(max_length=255)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.STUDENT)
    student_id = models.CharField(max_length=50, blank=True, null=True)
    course = models.CharField(max_length=100, blank=True, null=True)
    year = models.CharField(max_length=20, blank=True, null=True)
    department = models.ForeignKey(
        Department, on_delete=models.SET_NULL, null=True, blank=True, related_name='users'
    )
    google_id = models.CharField(max_length=255, unique=True, null=True, blank=True)
    auth_provider = models.CharField(
        max_length=20, choices=AuthProvider.choices, default=AuthProvider.EMAIL
    )
    avatar_url = models.URLField(max_length=500, blank=True, default='')
    avatar_data = models.TextField(blank=True, default='')
    is_email_verified = models.BooleanField(default=False)
    two_factor_enabled = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(auto_now_add=True)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['full_name']

    class Meta:
        ordering = ['-date_joined']
        indexes = [
            models.Index(fields=['is_active', 'role', 'full_name']),
        ]

    def __str__(self):
        return f"{self.full_name} ({self.email})"

    @property
    def is_student(self):
        return self.role == self.Role.STUDENT

    @property
    def is_dept_admin(self):
        return self.role == self.Role.DEPT_ADMIN

    @property
    def is_super_admin(self):
        return self.role == self.Role.SUPER_ADMIN


class EmailOTP(models.Model):
    """Hashed 6-digit email verification / 2FA / password-reset OTP."""

    class Purpose(models.TextChoices):
        SIGNUP = 'signup', 'Email Verification'
        LOGIN_2FA = 'login_2fa', 'Login 2FA'
        PASSWORD_RESET = 'password_reset', 'Password Reset'

    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='email_otps', null=True, blank=True
    )
    email = models.EmailField(db_index=True)
    purpose = models.CharField(max_length=30, choices=Purpose.choices)
    code_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"OTP({self.email}, {self.purpose}, used={self.is_used})"


class VapidConfig(models.Model):
    """Singleton VAPID keypair used for Web Push when env vars are not set."""
    public_key = models.TextField()
    private_key = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"VapidConfig({self.created_at})"


class PushSubscription(models.Model):
    """Browser/PWA Web Push subscription for offline background notifications."""
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='push_subscriptions'
    )
    endpoint = models.URLField(max_length=500, unique=True)
    p256dh = models.CharField(max_length=255)
    auth = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['user']),
        ]

    def __str__(self):
        return f"PushSub(user={self.user_id})"


class ExpoPushToken(models.Model):
    """Native Android/iOS Expo Push token for background alerts when app is closed."""
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='expo_push_tokens'
    )
    token = models.CharField(max_length=255, unique=True)
    platform = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['user']),
        ]

    def __str__(self):
        return f"ExpoPushToken(user={self.user_id}, {self.platform})"


class WhatsAppOTP(models.Model):
    """Hashed 6-digit OTP sent via Meta WhatsApp Cloud API."""
    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='whatsapp_otps', null=True, blank=True
    )
    phone_number = models.CharField(max_length=20, db_index=True)
    code_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"WhatsAppOTP({self.phone_number}, used={self.is_used})"
