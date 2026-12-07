from django.urls import path
from . import views

urlpatterns = [
    path('hub/summary/', views.campus_hub_summary, name='campus_hub_summary'),
    path('attendance/', views.attendance_list_create, name='attendance_list_create'),
    path('attendance/import-csv/', views.attendance_import_csv, name='attendance_import_csv'),
    path('attendance/<int:pk>/', views.attendance_detail, name='attendance_detail'),
    path('attendance/<int:pk>/mark/', views.attendance_mark, name='attendance_mark'),
    path('timetable/', views.timetable_list_create, name='timetable_list_create'),
    path('timetable/import-csv/', views.timetable_import_csv, name='timetable_import_csv'),
    path('timetable/<int:pk>/', views.timetable_delete, name='timetable_delete'),
    path('rooms/live/', views.rooms_live_finder, name='rooms_live_finder'),
    path('rooms/import-csv/', views.rooms_import_csv, name='rooms_import_csv'),
    path('resources/', views.resources_list_create, name='resources_list_create'),
    path('resources/<int:pk>/flashcards/', views.resource_flashcards, name='resource_flashcards'),
    path('resources/<int:pk>/verify/', views.resource_verify, name='resource_verify'),
    path('flashcards/complete/', views.flashcard_complete_xp, name='flashcard_complete_xp'),
    path('cabins/', views.cabins_list_create, name='cabins_list_create'),
    path('cabins/import-csv/', views.cabins_import_csv, name='cabins_import_csv'),
    path('cabins/<int:pk>/status/', views.cabin_update_status, name='cabin_update_status'),
    path('doubts/', views.doubts_list_create, name='doubts_list_create'),
    path('doubts/<int:pk>/reply/', views.doubt_add_reply, name='doubt_add_reply'),
    path('doubts/<int:pk>/helpful/<int:reply_id>/', views.doubt_mark_helpful, name='doubt_mark_helpful'),
    path('lost-found/', views.lost_found_list_create, name='lost_found_list_create'),
    path('lost-found/<int:pk>/handover/', views.lost_found_handover, name='lost_found_handover'),
]
