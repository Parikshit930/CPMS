from django.urls import path
from . import views

urlpatterns = [
    path('', views.movement_list, name='movement_list'),
    path('create/', views.movement_create, name='movement_create'),
    path('faculty-options/', views.faculty_options, name='movement_faculty_options'),
    path('analytics/', views.movement_analytics, name='movement_analytics'),
    path('notifications/', views.movement_notifications, name='movement_notifications'),
    path('notifications/mark-read/', views.mark_notifications_read, name='movement_notifications_read'),
    path('sync-state/', views.movement_sync_state, name='movement_sync_state'),
    path('<int:pk>/faculty-decision/', views.faculty_decision, name='movement_faculty_decision'),
    path('<int:pk>/lecturer-decision/', views.lecturer_decision, name='movement_lecturer_decision'),
    path('<int:pk>/arrival/', views.submit_arrival_photo, name='movement_submit_arrival'),
    path('<int:pk>/arrival-photo/', views.get_arrival_photo, name='movement_arrival_photo'),
    path('<int:pk>/arrival-verify/', views.verify_arrival, name='movement_verify_arrival'),
    path('<int:pk>/return-request/', views.request_return, name='movement_request_return'),
    path('<int:pk>/return-confirm/', views.confirm_return, name='movement_confirm_return'),
]
