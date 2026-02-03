from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    CustomTokenObtainPairView,
    student_register,
    admin_register,
    me,
    me_update,
    forgot_password,
    reset_password,
    DepartmentListCreate,
    DepartmentDetail,
    UserList,
    admin_create,
)

urlpatterns = [
    path('login/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('register/student/', student_register, name='student_register'),
    path('register/admin/', admin_register, name='admin_register'),
    path('forgot-password/', forgot_password, name='forgot_password'),
    path('reset-password/', reset_password, name='reset_password'),
    path('me/', me, name='me'),
    path('me/update/', me_update, name='me_update'),
    path('departments/', DepartmentListCreate.as_view(), name='department_list'),
    path('departments/<int:pk>/', DepartmentDetail.as_view(), name='department_detail'),
    path('users/', UserList.as_view(), name='user_list'),
    path('users/create-admin/', admin_create, name='admin_create'),
]
