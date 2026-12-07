import base64
import json
import os
import threading

import requests
from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid01
from pywebpush import WebPushException, webpush

from .models import ExpoPushToken, PushSubscription, VapidConfig

_VAPID_LOCK = threading.Lock()


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode('ascii')


def get_vapid_keys() -> tuple[str, str]:
    """Return (public_key_b64url, private_key_pem_or_b64url) from env or DB singleton."""
    env_pub = (os.environ.get('VAPID_PUBLIC_KEY') or '').strip()
    env_priv = (os.environ.get('VAPID_PRIVATE_KEY') or '').strip()
    if env_pub and env_priv:
        return env_pub, env_priv

    with _VAPID_LOCK:
        cfg = VapidConfig.objects.first()
        if cfg:
            return cfg.public_key, cfg.private_key

        vapid = Vapid01()
        vapid.generate_keys()
        pub_bytes = vapid.public_key.public_bytes(
            encoding=serialization.Encoding.X962,
            format=serialization.PublicFormat.UncompressedPoint,
        )
        priv_bytes = vapid.private_key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption(),
        )
        pub_str = _b64url(pub_bytes)
        priv_str = priv_bytes.decode('utf-8')
        cfg = VapidConfig.objects.create(public_key=pub_str, private_key=priv_str)
        return cfg.public_key, cfg.private_key


def _dispatch_push(user_id: int, title: str, body: str, url: str = '/', tag: str | None = None):
    try:
        subs = list(PushSubscription.objects.filter(user_id=user_id))
        if not subs:
            return
        _, priv_key = get_vapid_keys()
        subject = (os.environ.get('VAPID_SUBJECT') or 'mailto:admin@krmu.edu.in').strip()
        payload = json.dumps({
            'title': title,
            'body': body,
            'url': url,
            'tag': tag or 'cpms-push',
        })
        for sub in subs:
            try:
                webpush(
                    subscription_info={
                        'endpoint': sub.endpoint,
                        'keys': {
                            'p256dh': sub.p256dh,
                            'auth': sub.auth,
                        },
                    },
                    data=payload,
                    vapid_private_key=priv_key,
                    vapid_claims={'sub': subject},
                    ttl=3600,
                )
            except WebPushException as exc:
                status_code = getattr(getattr(exc, 'response', None), 'status_code', None)
                if status_code in (404, 410):
                    PushSubscription.objects.filter(pk=sub.pk).delete()
            except Exception:
                pass
    except Exception:
        pass

    # Also dispatch to native Android/iOS Expo Push tokens (free Expo Push API)
    try:
        expo_tokens = list(ExpoPushToken.objects.filter(user_id=user_id).values_list('token', flat=True))
        if expo_tokens:
            messages = [
                {
                    'to': tok,
                    'sound': 'default',
                    'title': title,
                    'body': body,
                    'priority': 'high',
                    'channelId': 'cpms-alerts',
                    'data': {'url': url, 'tag': tag or 'cpms-push'},
                }
                for tok in expo_tokens
            ]
            resp = requests.post(
                'https://exp.host/--/api/v2/push/send',
                json=messages,
                headers={'Accept': 'application/json', 'Content-Type': 'application/json'},
                timeout=10,
            )
            if resp.status_code == 200:
                results = (resp.json() or {}).get('data') or []
                for idx, item in enumerate(results):
                    if (
                        isinstance(item, dict)
                        and item.get('status') == 'error'
                        and item.get('details', {}).get('error') == 'DeviceNotRegistered'
                        and idx < len(expo_tokens)
                    ):
                        ExpoPushToken.objects.filter(token=expo_tokens[idx]).delete()
    except Exception:
        pass


def send_web_push_to_user(user_id: int, title: str, body: str, url: str = '/', tag: str | None = None):
    """Send Web Push asynchronously so API responses stay fast."""
    if not user_id:
        return
    threading.Thread(
        target=_dispatch_push,
        args=(user_id, title, body, url, tag),
        daemon=True,
    ).start()
