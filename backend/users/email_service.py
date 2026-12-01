"""
Free Email OTP Delivery & Verification Service.
Supports (in priority order):
  1. Brevo HTTP API (BREVO_API_KEY) — 300 free emails/day over HTTPS port 443
  2. Resend HTTP API (RESEND_API_KEY) — 3,000 free emails/month over HTTPS port 443
  3. Free Google Apps Script Gmail Relay (GMAIL_WEBHOOK_URL) — sends via your own Gmail over HTTPS
  4. Django EmailBackend (Gmail SMTP with App Password in prod, console logger in local DEBUG)
"""
import hashlib
import hmac
import logging
import secrets
from datetime import timedelta

import requests
from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .models import EmailOTP

logger = logging.getLogger(__name__)

OTP_EXPIRY_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_COOLDOWN_SECONDS = 45


def _hash_otp(email: str, purpose: str, otp: str) -> str:
    secret = settings.SECRET_KEY.encode('utf-8')
    msg = f"{email.strip().lower()}:{purpose}:{otp.strip()}".encode('utf-8')
    return hmac.new(secret, msg, hashlib.sha256).hexdigest()


def send_otp_email_free(recipient_email: str, full_name: str, otp: str, purpose: str) -> tuple[bool, str]:
    """Send 6-digit OTP using whichever free provider is configured."""
    purpose_titles = {
        EmailOTP.Purpose.SIGNUP: 'Verify Your Email Address',
        EmailOTP.Purpose.LOGIN_2FA: 'Your Login Verification Code',
        EmailOTP.Purpose.PASSWORD_RESET: 'Password Reset Verification Code',
    }
    subject = f"KRMU CPMS — {purpose_titles.get(purpose, 'Verification Code')}"
    sender_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@krmu.edu')
    sender_name = 'KRMU Smart CPMS'

    text_body = (
        f"Hello {full_name or 'User'},\n\n"
        f"Your 6-digit verification code is: {otp}\n\n"
        f"This code expires in {OTP_EXPIRY_MINUTES} minutes. "
        f"Never share this code with anyone.\n\n"
        f"— KRMU Smart College Problem Management System"
    )
    html_body = (
        f"<div style='font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto;padding:24px;"
        f"border:1px solid #e2e8f0;border-radius:12px;'>"
        f"<h2 style='color:#059669;margin-top:0;'>{purpose_titles.get(purpose, 'Verification Code')}</h2>"
        f"<p>Hello <strong>{full_name or 'User'}</strong>,</p>"
        f"<p>Use the 6-digit OTP below to complete your verification:</p>"
        f"<div style='font-size:32px;font-weight:700;letter-spacing:8px;text-align:center;"
        f"background:#ecfdf5;color:#065f46;padding:16px;border-radius:8px;margin:20px 0;'>{otp}</div>"
        f"<p style='color:#64748b;font-size:13px;'>Valid for {OTP_EXPIRY_MINUTES} minutes. "
        f"If you did not request this, you can safely ignore this email.</p>"
        f"</div>"
    )

    errors = []

    # 1. Brevo HTTP API (Free 300/day over HTTPS, never blocked by cloud SMTP firewalls)
    brevo_key = getattr(settings, 'BREVO_API_KEY', '')
    if brevo_key:
        try:
            resp = requests.post(
                'https://api.brevo.com/v3/smtp/email',
                headers={'api-key': brevo_key, 'Content-Type': 'application/json'},
                json={
                    'sender': {'name': sender_name, 'email': sender_email},
                    'to': [{'email': recipient_email, 'name': full_name or recipient_email}],
                    'subject': subject,
                    'htmlContent': html_body,
                    'textContent': text_body,
                },
                timeout=10,
            )
            if resp.status_code in (200, 201, 202):
                return True, 'brevo'
            err = f'Brevo HTTP {resp.status_code}: {resp.text[:160]}'
            logger.warning(err)
            errors.append(err)
        except Exception as exc:
            err = f'Brevo request failed: {exc}'
            logger.warning(err)
            errors.append(err)

    # 2. Resend HTTP API (Free 3,000/month over HTTPS)
    resend_key = getattr(settings, 'RESEND_API_KEY', '')
    if resend_key:
        try:
            resp = requests.post(
                'https://api.resend.com/emails',
                headers={'Authorization': f'Bearer {resend_key}', 'Content-Type': 'application/json'},
                json={
                    'from': f'{sender_name} <{sender_email}>',
                    'to': [recipient_email],
                    'subject': subject,
                    'html': html_body,
                    'text': text_body,
                },
                timeout=10,
            )
            if resp.status_code in (200, 201):
                return True, 'resend'
            err = f'Resend HTTP {resp.status_code}: {resp.text[:160]}'
            logger.warning(err)
            errors.append(err)
        except Exception as exc:
            err = f'Resend request failed: {exc}'
            logger.warning(err)
            errors.append(err)

    # 3. Free Google Apps Script Gmail Webhook (sends directly from your Gmail over HTTPS)
    webhook_url = getattr(settings, 'GMAIL_WEBHOOK_URL', '')
    if webhook_url:
        try:
            resp = requests.post(
                webhook_url,
                json={
                    'secret': getattr(settings, 'GMAIL_WEBHOOK_SECRET', ''),
                    'to': recipient_email,
                    'subject': subject,
                    'body': text_body,
                    'html': html_body,
                },
                timeout=10,
            )
            if resp.status_code == 200:
                return True, 'gmail_webhook'
            err = f'Gmail webhook HTTP {resp.status_code}: {resp.text[:160]}'
            logger.warning(err)
            errors.append(err)
        except Exception as exc:
            err = f'Gmail webhook failed: {exc}'
            logger.warning(err)
            errors.append(err)

    # 4. Django EmailBackend (Gmail SMTP if configured, or Console Backend in local DEBUG)
    try:
        has_smtp = bool(getattr(settings, 'EMAIL_HOST_USER', '') and getattr(settings, 'EMAIL_HOST_PASSWORD', ''))
        if settings.DEBUG or has_smtp or 'locmem' in getattr(settings, 'EMAIL_BACKEND', ''):
            send_mail(
                subject=subject,
                message=text_body,
                from_email=sender_email,
                recipient_list=[recipient_email],
                html_message=html_body,
                fail_silently=False,
            )
            return True, ('smtp' if has_smtp else 'console')
    except Exception as exc:
        err = f'SMTP failed: {exc}'
        logger.warning(err)
        errors.append(err)

    if errors:
        return False, errors[0]

    logger.error('No working email delivery provider configured for OTP to %s', recipient_email)
    return False, 'none'


def issue_email_otp(user, email: str, purpose: str, enforce_cooldown: bool = False) -> tuple[bool, str, int]:
    """
    Create a fresh 6-digit OTP in DB (invalidating older unused ones for same email+purpose)
    and send it via free email delivery.
    Returns (sent_ok, provider_or_reason, retry_after_seconds).
    """
    normalized_email = email.strip().lower()
    now = timezone.now()

    if enforce_cooldown:
        latest = EmailOTP.objects.filter(
            email=normalized_email, purpose=purpose, is_used=False
        ).first()
        if latest:
            elapsed = (now - latest.created_at).total_seconds()
            if elapsed < OTP_RESEND_COOLDOWN_SECONDS:
                wait = int(OTP_RESEND_COOLDOWN_SECONDS - elapsed)
                return False, 'cooldown', max(1, wait)

    # Invalidate older active OTPs for this email + purpose
    EmailOTP.objects.filter(
        email=normalized_email, purpose=purpose, is_used=False
    ).update(is_used=True)

    otp = f"{secrets.randbelow(1_000_000):06d}"
    EmailOTP.objects.create(
        user=user,
        email=normalized_email,
        purpose=purpose,
        code_hash=_hash_otp(normalized_email, purpose, otp),
        expires_at=now + timedelta(minutes=OTP_EXPIRY_MINUTES),
    )

    full_name = user.full_name if user else ''
    sent_ok, provider = send_otp_email_free(normalized_email, full_name, otp, purpose)
    return sent_ok, provider, 0


def verify_email_otp(email: str, purpose: str, otp: str, consume: bool = True) -> tuple[bool, str, EmailOTP | None]:
    """
    Verify a 6-digit OTP code securely with attempt limiting.
    Returns (is_valid, error_message, otp_record).
    """
    normalized_email = (email or '').strip().lower()
    code = (otp or '').strip()
    if not normalized_email or len(code) != 6 or not code.isdigit():
        return False, 'Please enter a valid 6-digit OTP code.', None

    record = EmailOTP.objects.filter(
        email=normalized_email, purpose=purpose, is_used=False
    ).first()

    if not record:
        return False, 'No active verification code found. Please request a new OTP.', None

    if record.expires_at < timezone.now():
        record.is_used = True
        record.save(update_fields=['is_used'])
        return False, 'Verification code has expired. Please request a new OTP.', None

    if record.attempts >= OTP_MAX_ATTEMPTS:
        record.is_used = True
        record.save(update_fields=['is_used'])
        return False, 'Too many invalid attempts. Please request a new OTP.', None

    expected_hash = _hash_otp(normalized_email, purpose, code)
    if not hmac.compare_digest(record.code_hash, expected_hash):
        record.attempts += 1
        if record.attempts >= OTP_MAX_ATTEMPTS:
            record.is_used = True
            record.save(update_fields=['attempts', 'is_used'])
            return False, 'Too many invalid attempts. Please request a new OTP.', None
        record.save(update_fields=['attempts'])
        remaining = OTP_MAX_ATTEMPTS - record.attempts
        return False, f'Invalid OTP code. {remaining} attempt(s) remaining.', None

    if consume:
        record.is_used = True
        record.save(update_fields=['is_used'])

    return True, '', record
