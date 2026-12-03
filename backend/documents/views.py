from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.tenant_context import resolve_request_tenant
from accounts.permissions import TenantWorkspacePermission
from .models import Document, DocumentDesignProfile, DocumentLineItem
from .serializers import DocumentSerializer, DocumentDesignProfileSerializer
from .rendering import render_document_pdf


class DocumentViewSet(viewsets.ModelViewSet):
    queryset = Document.objects.select_related('tenant', 'business', 'customer', 'payment').prefetch_related('line_items').all()
    serializer_class = DocumentSerializer
    permission_classes = [IsAuthenticated, TenantWorkspacePermission]

    def get_queryset(self):
        queryset = Document.objects.select_related('tenant', 'business', 'customer', 'payment').prefetch_related('line_items').all()
        if not self.request.user.is_superuser:
            tenant = resolve_request_tenant(self.request)
            queryset = queryset.filter(tenant_id=tenant.id)
        business_id = self.request.query_params.get('business_id')
        if business_id:
            queryset = queryset.filter(business_id=business_id)
        document_type = self.request.query_params.get('document_type')
        if document_type:
            queryset = queryset.filter(document_type=document_type)
        return queryset

    @action(detail=True, methods=['post'], url_path='convert-to-invoice')
    @transaction.atomic
    def convert_to_invoice(self, request, pk=None):
        source = self.get_queryset().select_for_update().get(pk=pk)
        if source.document_type != Document.DOCUMENT_TYPE_QUOTATION:
            return Response({'detail': 'Only quotations can be converted to invoices.'}, status=status.HTTP_400_BAD_REQUEST)
        if source.status not in (Document.STATUS_ISSUED, Document.STATUS_ACCEPTED):
            return Response({'detail': 'Only issued or accepted quotations can be converted.'}, status=status.HTTP_400_BAD_REQUEST)
        if source.converted_documents.filter(document_type=Document.DOCUMENT_TYPE_INVOICE).exists():
            return Response({'detail': 'This quotation has already been converted to an invoice.'}, status=status.HTTP_409_CONFLICT)

        serializer = DocumentSerializer(context=self.get_serializer_context())
        invoice = Document.objects.create(
            tenant=source.tenant,
            business=source.business,
            customer=source.customer,
            document_type=Document.DOCUMENT_TYPE_INVOICE,
            document_number=serializer._generate_document_number(source.business, Document.DOCUMENT_TYPE_INVOICE),
            status=Document.STATUS_DRAFT,
            issue_date=timezone.localdate(),
            notes=source.notes,
            source_document=source,
        )
        for item in source.line_items.all():
            DocumentLineItem.objects.create(
                document=invoice,
                description=item.description,
                quantity=item.quantity,
                unit_of_measure=item.unit_of_measure,
                unit_price=item.unit_price,
                discount=item.discount,
                tax_rate=item.tax_rate,
            )
        invoice.refresh_from_db()
        return Response(DocumentSerializer(invoice, context=self.get_serializer_context()).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'], url_path='pdf')
    def pdf(self, request, pk=None):
        document = self.get_object()
        if not document.issued_snapshot:
            from rest_framework.exceptions import ValidationError
            raise ValidationError('Only issued documents with a preserved snapshot can be downloaded as PDF.')
        pdf_bytes = render_document_pdf(document)
        filename = f"{document.document_number}.pdf".replace('"', '').replace('\\\\', '')
        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        response['Content-Length'] = str(len(pdf_bytes))
        return response



class DocumentDesignProfileViewSet(viewsets.ModelViewSet):
    serializer_class = DocumentDesignProfileSerializer
    permission_classes = [IsAuthenticated, TenantWorkspacePermission]

    def get_queryset(self):
        queryset = DocumentDesignProfile.objects.select_related("business")
        if not self.request.user.is_superuser:
            tenant = resolve_request_tenant(self.request)
            queryset = queryset.filter(business__tenant_id=tenant.id)
        business_id = self.request.query_params.get("business_id")
        if business_id:
            queryset = queryset.filter(business_id=business_id)
        return queryset
