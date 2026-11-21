from mimetypes import guess_type

from django.http import FileResponse, Http404
from rest_framework.views import APIView
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from accounts.tenant_context import resolve_request_tenant
from accounts.permissions import TenantWorkspacePermission
from accounts.models import Tenant, TenantMembership
from .models import Business
from .serializers import BusinessSerializer


class BusinessViewSet(viewsets.ModelViewSet):
    queryset = Business.objects.select_related('tenant').all()
    serializer_class = BusinessSerializer
    permission_classes = [IsAuthenticated, TenantWorkspacePermission]

    def get_queryset(self):
        queryset = Business.objects.select_related('tenant').all()
        if not self.request.user.is_superuser:
            tenant = resolve_request_tenant(self.request)
            queryset = queryset.filter(tenant_id=tenant.id)
        active = self.request.query_params.get('active')
        if active is not None:
            queryset = queryset.filter(is_active=active.lower() == 'true')
        return queryset


class BusinessLogoView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, business_id):
        raw_tenant_id = request.query_params.get('tenant_id')
        try:
            tenant_id = int(raw_tenant_id)
        except (TypeError, ValueError):
            raise Http404
        if request.user.is_superuser:
            tenant = Tenant.objects.filter(pk=tenant_id, is_active=True).first()
        else:
            tenant = Tenant.objects.filter(
                pk=tenant_id, is_active=True,
                memberships__user=request.user,
                memberships__is_active=True,
            ).first()
        if tenant is None:
            raise Http404
        business = Business.objects.filter(pk=business_id, tenant=tenant).first()
        if business is None or not business.logo:
            raise Http404
        try:
            logo_file = business.logo.open('rb')
        except (OSError, ValueError):
            raise Http404
        response = FileResponse(logo_file, content_type=guess_type(business.logo.name)[0] or 'application/octet-stream')
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response
