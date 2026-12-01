from django.urls import path
from .views import (
    ml_insights_view,
    ml_predict_view,
    ml_public_summary_view,
    ml_retrain_view,
)

urlpatterns = [
    path('predict/', ml_predict_view, name='ml_predict'),
    path('public-summary/', ml_public_summary_view, name='ml_public_summary'),
    path('insights/', ml_insights_view, name='ml_insights'),
    path('retrain/', ml_retrain_view, name='ml_retrain'),
]
