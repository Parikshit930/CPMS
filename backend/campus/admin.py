from django.contrib import admin
from .models import (
    CampusRoom,
    DoubtPost,
    DoubtReply,
    FacultyCabin,
    LostFoundItem,
    PersonalTimetableSlot,
    StudentCourseAttendance,
    StudyResource,
    UniversityTimetableSlot,
)

admin.site.register(StudentCourseAttendance)
admin.site.register(PersonalTimetableSlot)
admin.site.register(CampusRoom)
admin.site.register(UniversityTimetableSlot)
admin.site.register(StudyResource)
admin.site.register(FacultyCabin)
admin.site.register(DoubtPost)
admin.site.register(DoubtReply)
admin.site.register(LostFoundItem)
