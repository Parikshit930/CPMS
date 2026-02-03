from django.urls import path, include
from .views import (
    CategoryListCreate,
    CategoryDetail,
    ComplaintList,
    ComplaintCreate,
    ComplaintDetail,
    ComplaintUpdateStatus,
    complaint_add_timeline,
    FeedbackCreate,
    dashboard_stats,
    analytics,
    export_complaints_csv,
)

urlpatterns = [
    path('categories/', CategoryListCreate.as_view(), name='category_list'),
    path('categories/<int:pk>/', CategoryDetail.as_view(), name='category_detail'),
    path('complaints/', ComplaintList.as_view(), name='complaint_list'),
    path('complaints/create/', ComplaintCreate.as_view(), name='complaint_create'),
    path('complaints/<int:pk>/', ComplaintDetail.as_view(), name='complaint_detail'),
    path('complaints/<int:pk>/update/', ComplaintUpdateStatus.as_view(), name='complaint_update'),
    path('complaints/<int:pk>/timeline/', complaint_add_timeline, name='complaint_timeline'),
    path('complaints/<int:pk>/feedback/', FeedbackCreate.as_view(), name='complaint_feedback'),
    path('dashboard/stats/', dashboard_stats, name='dashboard_stats'),
    path('analytics/', analytics, name='analytics'),
    path('complaints/export/csv/', export_complaints_csv, name='export_complaints_csv'),
]
