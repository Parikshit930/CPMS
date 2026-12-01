"""
Cryptographic Google OAuth2 ID Token & Access Token verification.
Uses google-auth if installed, falling back to PyJWT RS256 JWKS verification.
"""
import jwt
import requests
from django.conf import settings

GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs'
GOOGLE_TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo'
GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo'
GOOGLE_ISSUERS = ('https://accounts.google.com', 'accounts.google.com')

_JWKS_CLIENT = jwt.PyJWKClient(GOOGLE_CERTS_URL, cache_keys=True)


class GoogleTokenError(Exception):
    """Raised when Google token verification fails."""


def verify_google_id_token(credential: str) -> dict:
    """Verify a Google Identity Services ID token (JWT) against GOOGLE_CLIENT_ID."""
    client_id = (getattr(settings, 'GOOGLE_CLIENT_ID', '') or '').strip()
    if not client_id:
        raise GoogleTokenError('Google login is not configured on the server (missing GOOGLE_CLIENT_ID).')

    if not credential or not isinstance(credential, str):
        raise GoogleTokenError('Missing Google credential token.')

    payload = None
    # Prefer official google-auth verifier when available
    try:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token as google_id_token

        payload = google_id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            client_id,
            clock_skew_in_seconds=10,
        )
    except ImportError:
        try:
            signing_key = _JWKS_CLIENT.get_signing_key_from_jwt(credential)
            payload = jwt.decode(
                credential,
                signing_key.key,
                algorithms=['RS256'],
                audience=client_id,
                leeway=10,
                options={'verify_exp': True},
            )
        except Exception as exc:
            raise GoogleTokenError(f'Invalid or expired Google token: {exc}') from exc
    except Exception as exc:
        raise GoogleTokenError(f'Invalid or expired Google token: {exc}') from exc

    if not payload or payload.get('iss') not in GOOGLE_ISSUERS:
        raise GoogleTokenError('Untrusted Google token issuer.')

    if not payload.get('email_verified'):
        raise GoogleTokenError('Your Google email address is not verified.')

    email = (payload.get('email') or '').strip().lower()
    sub = (payload.get('sub') or '').strip()
    if not email or not sub:
        raise GoogleTokenError('Google token is missing required user identity claims.')

    return {
        'google_id': sub,
        'email': email,
        'full_name': (payload.get('name') or email.split('@')[0]).strip(),
        'avatar_url': (payload.get('picture') or '').strip(),
        'email_verified': True,
    }


def verify_google_access_token(access_token: str) -> dict:
    """Verify an OAuth2 access token via Google's tokeninfo + userinfo endpoints."""
    client_id = (getattr(settings, 'GOOGLE_CLIENT_ID', '') or '').strip()
    if not client_id:
        raise GoogleTokenError('Google login is not configured on the server (missing GOOGLE_CLIENT_ID).')

    try:
        info_resp = requests.get(
            GOOGLE_TOKENINFO_URL,
            params={'access_token': access_token},
            timeout=8,
        )
        if info_resp.status_code != 200:
            raise GoogleTokenError('Invalid or expired Google access token.')
        info = info_resp.json()
        if info.get('aud') != client_id:
            raise GoogleTokenError('Google access token audience mismatch.')

        profile_resp = requests.get(
            GOOGLE_USERINFO_URL,
            headers={'Authorization': f'Bearer {access_token}'},
            timeout=8,
        )
        if profile_resp.status_code != 200:
            raise GoogleTokenError('Unable to fetch Google user profile.')
        profile = profile_resp.json()
    except GoogleTokenError:
        raise
    except Exception as exc:
        raise GoogleTokenError(f'Google verification error: {exc}') from exc

    if not profile.get('email_verified'):
        raise GoogleTokenError('Your Google email address is not verified.')

    email = (profile.get('email') or '').strip().lower()
    sub = (profile.get('sub') or '').strip()
    if not email or not sub:
        raise GoogleTokenError('Google profile is missing required email/sub fields.')

    return {
        'google_id': sub,
        'email': email,
        'full_name': (profile.get('name') or email.split('@')[0]).strip(),
        'avatar_url': (profile.get('picture') or '').strip(),
        'email_verified': True,
    }
