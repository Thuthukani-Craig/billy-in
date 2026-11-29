from decimal import Decimal
from io import BytesIO

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import Tenant, TenantMembership
from businesses.models import Business
from customers.models import Customer
from documents.models import Document, DocumentLineItem

User = get_user_model()


class BusinessCustomerDocumentRelationshipTest(TestCase):
    def setUp(self):
        self.tenant = Tenant.objects.create(name='Vala Tenant', slug='vala-tenant')
        self.business = Business.objects.create(
            tenant=self.tenant,
            name='Vala Technologies',
            email='hello@vala.co.za',
            is_active=True,
        )
        self.customer = Customer.objects.create(
            tenant=self.tenant,
            business=self.business,
            name='Ndlovu Projects',
            customer_type='COMPANY',
            email='info@ndlovu.co.za',
        )

    def test_customer_belongs_to_business(self):
        self.assertEqual(self.business.customers.count(), 1)
        self.assertEqual(self.business.customers.first(), self.customer)

    def test_document_business_customer_relationship_is_valid(self):
        document = Document.objects.create(
            tenant=self.tenant,
            business=self.business,
            customer=self.customer,
            document_type='INVOICE',
            document_number='VALA-INV-0001',
            status='issued',
            subtotal=Decimal('100.00'),
            tax_amount=Decimal('15.00'),
            total=Decimal('115.00'),
        )
        self.assertEqual(document.customer.business, document.business)

        item = DocumentLineItem.objects.create(
            document=document,
            description='Development work',
            quantity=Decimal('2.00'),
            unit_price=Decimal('50.00'),
            discount=Decimal('0.00'),
            tax_rate=Decimal('15.00'),
        )

        self.assertEqual(item.line_subtotal, Decimal('100.00'))
        self.assertEqual(item.line_tax, Decimal('15.00'))
        self.assertEqual(item.line_total, Decimal('115.00'))

    def test_mismatched_business_customer_relationship_is_invalid(self):
        other_business = Business.objects.create(
            tenant=self.tenant,
            name='MEGG Maintenance',
            email='admin@megg.co.za',
        )
        other_customer = Customer.objects.create(
            tenant=self.tenant,
            business=other_business,
            name='Another Client',
            customer_type='COMPANY',
        )

        document = Document(
            tenant=self.tenant,
            business=self.business,
            customer=other_customer,
            document_type='INVOICE',
            document_number='VALA-INV-0002',
        )

        with self.assertRaises(ValidationError):
            document.full_clean()


class BusinessApiValidationTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='megg-owner', password='StrongPass123!')
        self.tenant = Tenant.objects.create(name='MEGG Tenant', slug='megg-tenant')
        TenantMembership.objects.create(user=self.user, tenant=self.tenant, role=TenantMembership.ROLE_OWNER, is_active=True)
        self.client.login(username='megg-owner', password='StrongPass123!')
        self.api_client = APIClient()
        self.api_client.force_authenticate(user=self.user)

    def tearDown(self):
        for business in Business.objects.filter(tenant=self.tenant):
            if business.logo:
                business.logo.delete(save=False)

    def test_duplicate_business_name_in_same_tenant_returns_validation_error(self):
        Business.objects.create(tenant=self.tenant, name='MEGG Group', email='first@megg.co.za')

        response = self.client.post(
            '/api/v1/businesses/',
            {'name': 'MEGG Group', 'trading_name': 'MEGG Group', 'email': 'second@megg.co.za'},
            content_type='application/json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('name', response.json())

    def test_multi_tenant_user_must_select_workspace_before_creating_business(self):
        other_tenant = Tenant.objects.create(name='Mavha Tenant', slug='mavha-tenant')
        user = User.objects.create_user(username='multi-tenant-user', password='StrongPass123!')
        TenantMembership.objects.create(user=user, tenant=self.tenant, role=TenantMembership.ROLE_OWNER, is_active=True)
        TenantMembership.objects.create(user=user, tenant=other_tenant, role=TenantMembership.ROLE_MANAGER, is_active=True)

        self.client.force_login(user)

        blocked = self.client.post(
            '/api/v1/businesses/',
            {'name': 'Multi Tenant Group', 'trading_name': 'Multi Tenant Group', 'email': 'multi@company.co.za'},
            content_type='application/json',
        )
        self.assertEqual(blocked.status_code, 403)

        allowed = self.client.post(
            '/api/v1/businesses/',
            {'name': 'Multi Tenant Group', 'trading_name': 'Multi Tenant Group', 'email': 'multi@company.co.za'},
            content_type='application/json',
            HTTP_X_TENANT_ID=self.tenant.id,
        )

        self.assertEqual(allowed.status_code, 201)
        self.assertEqual(allowed.json()['tenant'], self.tenant.id)

    def make_logo(self, image_format='PNG', name='logo.png'):
        image = Image.new('RGBA' if image_format == 'PNG' else 'RGB', (240, 80), (20, 80, 150, 180) if image_format == 'PNG' else (20, 80, 150))
        buffer = BytesIO()
        image.save(buffer, format=image_format)
        return SimpleUploadedFile(name, buffer.getvalue(), content_type='image/png' if image_format == 'PNG' else 'image/jpeg')

    @override_settings(IS_VERCEL=True, CLOUDINARY_URL='')
    def test_logo_upload_returns_actionable_error_when_remote_storage_is_not_configured(self):
        response = self.client.post('/api/v1/businesses/', {
            'name': 'Storage Not Configured', 'logo': self.make_logo(),
        }, HTTP_X_TENANT_ID=self.tenant.id)

        self.assertEqual(response.status_code, 400)
        self.assertIn('logo', response.json())
        self.assertFalse(Business.objects.filter(tenant=self.tenant, name='Storage Not Configured').exists())

    def test_logo_upload_replace_and_remove(self):
        response = self.client.post('/api/v1/businesses/', {
            'name': 'Logo Company', 'logo': self.make_logo(),
        }, HTTP_X_TENANT_ID=self.tenant.id)
        self.assertEqual(response.status_code, 201, response.json())
        business = Business.objects.get(pk=response.json()['id'])
        original_name = business.logo.name
        self.assertTrue(original_name.startswith('business_logos/'))
        self.assertIn('/logo/?tenant_id=', response.json()['logo_url'])

        logo_response = self.client.get(f"/api/v1/businesses/{business.id}/logo/?tenant_id={self.tenant.id}")
        self.assertEqual(logo_response.status_code, 200)
        self.assertEqual(logo_response['Content-Type'], 'image/png')
        self.assertEqual(logo_response['Cache-Control'], 'private, no-store')
        self.assertTrue(b'PNG' in b''.join(logo_response.streaming_content))

        replaced = self.api_client.patch(f'/api/v1/businesses/{business.id}/', {
            'logo': self.make_logo('JPEG', 'replacement.jpg'),
        }, format='multipart', HTTP_X_TENANT_ID=self.tenant.id)
        self.assertEqual(replaced.status_code, 200, replaced.json())
        business.refresh_from_db()
        self.assertNotEqual(business.logo.name, original_name)

        removed = self.api_client.patch(f'/api/v1/businesses/{business.id}/', {
            'clear_logo': 'true',
        }, format='multipart', HTTP_X_TENANT_ID=self.tenant.id)
        self.assertEqual(removed.status_code, 200, removed.json())
        business.refresh_from_db()
        self.assertFalse(business.logo)

    def test_logo_rejects_invalid_image_and_unsupported_format(self):
        invalid = self.client.post('/api/v1/businesses/', {
            'name': 'Invalid Logo', 'logo': SimpleUploadedFile('broken.png', b'not an image', content_type='image/png'),
        }, HTTP_X_TENANT_ID=self.tenant.id)
        self.assertEqual(invalid.status_code, 400)
        self.assertIn('logo', invalid.json())

        webp = self.make_logo('WEBP', 'logo.webp')
        unsupported = self.client.post('/api/v1/businesses/', {
            'name': 'Unsupported Logo', 'logo': webp,
        }, HTTP_X_TENANT_ID=self.tenant.id)
        self.assertEqual(unsupported.status_code, 400)
        self.assertIn('logo', unsupported.json())

        oversized_dimensions = Image.new('RGB', (5001, 1), (0, 0, 0))
        buffer = BytesIO()
        oversized_dimensions.save(buffer, format='PNG')
        dimension_response = self.client.post('/api/v1/businesses/', {
            'name': 'Oversized Dimensions', 'logo': SimpleUploadedFile('wide.png', buffer.getvalue(), content_type='image/png'),
        }, HTTP_X_TENANT_ID=self.tenant.id)
        self.assertEqual(dimension_response.status_code, 400)
        self.assertIn('logo', dimension_response.json())

    def test_logo_upload_cannot_cross_workspace_boundary(self):
        other_tenant = Tenant.objects.create(name='Other Logo Tenant', slug='other-logo-tenant')
        other_business = Business.objects.create(tenant=other_tenant, name='Private Logo Business')
        response = self.client.patch(f'/api/v1/businesses/{other_business.id}/', {
            'logo': self.make_logo(),
        }, HTTP_X_TENANT_ID=self.tenant.id)
        self.assertIn(response.status_code, (403, 404))
        other_business.refresh_from_db()
        self.assertFalse(other_business.logo)

    def test_logo_read_endpoint_requires_membership(self):
        other_tenant = Tenant.objects.create(name='Hidden Logo Tenant', slug='hidden-logo-tenant')
        hidden_business = Business.objects.create(tenant=other_tenant, name='Hidden Logo')
        hidden_business.logo.save('hidden.png', self.make_logo(), save=True)
        response = self.client.get(f'/api/v1/businesses/{hidden_business.id}/logo/?tenant_id={other_tenant.id}', HTTP_X_TENANT_ID=self.tenant.id)
        self.assertEqual(response.status_code, 404)
        hidden_business.logo.delete(save=False)

    def test_logo_read_endpoint_rejects_invalid_tenant_identifier(self):
        response = self.client.get('/api/v1/businesses/1/logo/?tenant_id=not-a-number')
        self.assertEqual(response.status_code, 404)
