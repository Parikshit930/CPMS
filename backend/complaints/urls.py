from django.urls import path
from .views import (
    CategoryDetail,
    CategoryListCreate,
    ComplaintCreate,
    ComplaintDetail,
    ComplaintList,
    ComplaintUpdateStatus,
    FeedbackCreate,
    analytics,
    complaint_add_timeline,
    complaint_reanalyze_ml,
    dashboard_stats,
    export_complaints_csv,
    notifications_list,
    sync_state,
)

urlpatterns = [
    path('categories/', CategoryListCreate.as_view(), name='category_list'),
    path('categories/<int:pk>/', CategoryDetail.as_view(), name='category_detail'),
    path('complaints/', ComplaintList.as_view(), name='complaint_list'),
    path('complaints/sync-state/', sync_state, name='complaint_sync_state'),
    path('complaints/create/', ComplaintCreate.as_view(), name='complaint_create'),
    path('complaints/export/csv/', export_complaints_csv, name='export_complaints_csv'),
    path('complaints/<int:pk>/', ComplaintDetail.as_view(), name='complaint_detail'),
    path('complaints/<int:pk>/update/', ComplaintUpdateStatus.as_view(), name='complaint_update'),
    path('complaints/<int:pk>/timeline/', complaint_add_timeline, name='complaint_timeline'),
    path('complaints/<int:pk>/ml-analyze/', complaint_reanalyze_ml, name='complaint_ml_analyze'),
    path('complaints/<int:pk>/feedback/', FeedbackCreate.as_view(), name='complaint_feedback'),
    path('notifications/', notifications_list, name='notifications_list'),
    path('dashboard/stats/', dashboard_stats, name='dashboard_stats'),
    path('analytics/', analytics, name='analytics'),
]
