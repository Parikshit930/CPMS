from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    from ml_engine.service import ensure_models_loaded
    ml_ok = False
    try:
        cache = ensure_models_loaded()
        ml_ok = cache.get('cat_model') is not None
    except Exception:
        ml_ok = False
    return Response({'status': 'ok', 'ml_ready': ml_ok})


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', health_check, name='health_check'),
    path('api/auth/', include('users.urls')),
    path('api/ml/', include('ml_engine.urls')),
    path('api/movements/', include('movements.urls')),
    path('api/todos/', include('todos.urls')),
    path('api/campus/', include('campus.urls')),
    path('api/', include('complaints.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
elif getattr(settings, 'SERVE_MEDIA', False):
    urlpatterns += [
        re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
    ]
