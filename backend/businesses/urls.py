from django.urls import path

from .views import BusinessLogoView, BusinessViewSet

urlpatterns = [
    path('<int:business_id>/logo/', BusinessLogoView.as_view(), name='business-logo'),
    path('', BusinessViewSet.as_view({'get': 'list', 'post': 'create'}), name='business-list'),
    path('<int:pk>/', BusinessViewSet.as_view({'get': 'retrieve', 'put': 'update', 'patch': 'partial_update', 'delete': 'destroy'}), name='business-detail'),
]
