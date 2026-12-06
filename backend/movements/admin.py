from django.contrib import admin
from .models import MovementAuditLog, MovementNotification, MovementRequest, MovementVisitRecord

admin.site.register(MovementRequest)
admin.site.register(MovementVisitRecord)
admin.site.register(MovementAuditLog)
admin.site.register(MovementNotification)
