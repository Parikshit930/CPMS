"""Custom security middleware for CPMS API responses."""


class SecurityHeadersMiddleware:
    """Attach baseline security headers and prevent caching of auth endpoints."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response.setdefault('X-Content-Type-Options', 'nosniff')
        response.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        response.setdefault(
            'Content-Security-Policy',
            "default-src 'none'; frame-ancestors 'none'",
        )
        response.setdefault(
            'Permissions-Policy',
            'camera=(), microphone=(), geolocation=()',
        )
        if request.path.startswith('/api/auth/'):
            response['Cache-Control'] = 'no-store, no-cache, must-revalidate, private'
            response['Pragma'] = 'no-cache'
        return response
