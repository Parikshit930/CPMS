from django.urls import path
from . import views

urlpatterns = [
    path('', views.task_list, name='todo_list'),
    path('create/', views.task_create, name='todo_create'),
    path('<int:pk>/toggle/', views.task_toggle, name='todo_toggle'),
    path('<int:pk>/delete/', views.task_delete, name='todo_delete'),
    path('leaderboard/', views.student_leaderboard, name='todo_leaderboard'),
]
