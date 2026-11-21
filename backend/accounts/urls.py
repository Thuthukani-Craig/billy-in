from django.urls import path

from .views import CsrfCookieView, CurrentUserView, FounderRegistrationView, LoginView, LogoutView, TenantViewSet, WorkspaceSetupView

urlpatterns = [
    path('auth/login/', LoginView.as_view(), name='login'),
    path('auth/csrf/', CsrfCookieView.as_view(), name='csrf-cookie'),
    path('auth/logout/', LogoutView.as_view(), name='logout'),
    path('auth/me/', CurrentUserView.as_view(), name='current-user'),
    path('auth/register-founder/', FounderRegistrationView.as_view(), name='register-founder'),
    path('auth/register/', FounderRegistrationView.as_view(), name='register'),
    path('auth/create-workspace/', WorkspaceSetupView.as_view(), name='create-workspace'),
    path('tenants/', TenantViewSet.as_view({'get': 'list', 'post': 'create'}), name='tenant-list'),
    path('tenants/<int:pk>/', TenantViewSet.as_view({'get': 'retrieve', 'put': 'update', 'patch': 'partial_update'}), name='tenant-detail'),
]
