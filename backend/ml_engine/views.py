from django.core.cache import cache as django_cache
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from users.permissions import IsSuperAdmin, IsSuperAdminOrDeptAdmin
from .service import get_full_insights, get_public_summary, predict_complaint, retrain_models


class MlPredictThrottle(ScopedRateThrottle):
    scope = 'ml_predict'


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([MlPredictThrottle])
def ml_predict_view(request):
    """
    Real-time ML triage endpoint.
    Authenticated users also get privacy-scoped similar_complaints;
    anonymous demo requests get pure model inference without touching DB records.
    """
    title = (request.data.get('title') or '').strip()
    description = (request.data.get('description') or '').strip()
    category_id = request.data.get('category')
    priority = request.data.get('priority')

    if len(title) + len(description) < 8:
        return Response(
            {'detail': 'Provide at least 8 characters of title or description for ML analysis.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    cat_int = None
    if category_id not in (None, '', 0):
        try:
            cat_int = int(category_id)
        except (TypeError, ValueError):
            cat_int = None

    auth_user = request.user if request.user.is_authenticated else None
    result = predict_complaint(
        title=title,
        description=description,
        category_id=cat_int,
        priority=priority or None,
        user=auth_user,
    )
    return Response(result, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([AllowAny])
def ml_public_summary_view(request):
    """Non-sensitive ML model card metrics for Landing showcase."""
    cache_key = 'ml:public_summary:v1'
    data = django_cache.get(cache_key)
    if data is None:
        data = get_public_summary()
        django_cache.set(cache_key, data, timeout=900)
    response = Response(data, status=status.HTTP_200_OK)
    response['Cache-Control'] = 'public, max-age=300, s-maxage=900'
    return response


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsSuperAdminOrDeptAdmin])
def ml_insights_view(request):
    """Full ML Studio benchmarks, confusion matrix, clusters, and live stats."""
    return Response(get_full_insights(user=request.user), status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsSuperAdmin])
def ml_retrain_view(request):
    """Retrain all ML models using curated corpus + live DB complaints."""
    metadata = retrain_models()
    return Response(
        {
            'message': 'ML models retrained successfully.',
            'trained_at': metadata['trained_at'],
            'dataset': metadata['dataset'],
            'category_accuracy': metadata['category_classifier']['metrics']['test_accuracy'],
            'category_macro_f1': metadata['category_classifier']['metrics']['test_macro_f1'],
            'priority_accuracy': metadata['priority_classifier']['metrics']['test_accuracy'],
            'regressor_mae_hours': metadata['resolution_regressor']['metrics']['mae_hours'],
        },
        status=status.HTTP_200_OK,
    )
