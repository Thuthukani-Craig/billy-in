from django.conf import settings
from django.db import IntegrityError
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers
from uuid import uuid4

from accounts.tenant_context import resolve_request_tenant
from .models import Business


class BusinessSerializer(serializers.ModelSerializer):
    tenant = serializers.PrimaryKeyRelatedField(read_only=True)
    clear_logo = serializers.BooleanField(write_only=True, required=False, default=False)
    logo = serializers.ImageField(required=False, allow_null=True, use_url=False)
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = Business
        fields = [
            'id', 'tenant', 'name', 'trading_name', 'registration_number', 'vat_registration_number',
            'email', 'telephone', 'physical_address', 'postal_address', 'logo', 'logo_url', 'clear_logo',
            'primary_brand_colour', 'banking_institution', 'account_holder', 'account_number',
            'branch_code', 'account_type', 'payment_instructions', 'default_payment_terms',
            'invoice_footer', 'default_document_notes', 'is_active', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'tenant', 'created_at', 'updated_at']

    def get_logo_url(self, business):
        if not business.logo:
            return None
        request = self.context.get('request')
        path = f'/api/v1/businesses/{business.pk}/logo/?tenant_id={business.tenant_id}'
        return request.build_absolute_uri(path) if request else path

    def validate_name(self, value):
        normalized_name = (value or '').strip()
        if not normalized_name:
            raise serializers.ValidationError('Business name is required.')

        request = self.context.get('request')
        if not request or request.user.is_superuser:
            return normalized_name

        tenant = resolve_request_tenant(request)
        queryset = Business.objects.filter(tenant=tenant, name__iexact=normalized_name)
        if self.instance is not None:
            queryset = queryset.exclude(pk=self.instance.pk)

        if queryset.exists():
            raise serializers.ValidationError('A business with this name already exists in your workspace.')

        return normalized_name

    def validate_logo(self, uploaded):
        if uploaded is None:
            return uploaded
        if settings.IS_VERCEL and not settings.CLOUDINARY_URL:
            raise serializers.ValidationError(
                'Logo uploads are not configured on the production server. '
                'Please contact the administrator or save the business without a logo for now.'
            )
        if uploaded.size > 5 * 1024 * 1024:
            raise serializers.ValidationError('Logo must be 5 MB or smaller.')
        try:
            image = Image.open(uploaded)
            if image.format not in {'PNG', 'JPEG'}:
                raise serializers.ValidationError('Upload a PNG or JPG/JPEG image.')
            extension = 'png' if image.format == 'PNG' else 'jpg'
            width, height = image.size
            if width < 1 or height < 1 or width > 5000 or height > 5000:
                raise serializers.ValidationError('Logo dimensions must be no larger than 5000 × 5000 pixels.')
            image.verify()
            uploaded.seek(0)
            uploaded.name = f'{uuid4().hex}.{extension}'
        except serializers.ValidationError:
            raise
        except (UnidentifiedImageError, OSError, ValueError):
            raise serializers.ValidationError('This file is not a valid PNG or JPG/JPEG image.')
        return uploaded

    def validate(self, attrs):
        if attrs.get('clear_logo') and attrs.get('logo'):
            raise serializers.ValidationError({'logo': 'Choose either a logo upload or removal, not both.'})
        return super().validate(attrs)

    def update(self, instance, validated_data):
        clear_logo = validated_data.pop('clear_logo', False)
        old_logo_name = instance.logo.name if instance.logo else None
        logo_storage = instance.logo.storage if instance.logo else None
        if clear_logo:
            validated_data['logo'] = None
        updated = super().update(instance, validated_data)
        if old_logo_name and (clear_logo or (updated.logo and updated.logo.name != old_logo_name)):
            logo_storage.delete(old_logo_name)
        return updated

    def create(self, validated_data):
        validated_data.pop('clear_logo', None)
        request = self.context.get('request')
        if request:
            validated_data['tenant'] = resolve_request_tenant(request)

        try:
            return super().create(validated_data)
        except IntegrityError as exc:
            raise serializers.ValidationError({'name': 'A business with this name already exists in your workspace.'}) from exc
