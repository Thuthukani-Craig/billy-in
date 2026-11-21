from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import Tenant, TenantMembership
from businesses.models import Business
from .models import Customer


class CustomerApiSerializationTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username='customer-api-user', password='StrongPass123!')
        self.tenant = Tenant.objects.create(name='Customer API Tenant', slug='customer-api-tenant')
        TenantMembership.objects.create(user=self.user, tenant=self.tenant, role=TenantMembership.ROLE_OWNER)
        self.business = Business.objects.create(tenant=self.tenant, name='Customer API Business')
        Customer.objects.create(
            tenant=self.tenant,
            business=self.business,
            name='Existing Customer',
            customer_type=Customer.CUSTOMER_TYPE_COMPANY,
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_customer_list_serializes_tenant_foreign_key_as_id(self):
        response = self.client.get('/api/v1/customers/')

        self.assertEqual(response.status_code, 200)
        results = response.data['results'] if isinstance(response.data, dict) else response.data
        self.assertEqual(results[0]['tenant'], self.tenant.id)

    def test_customer_can_be_created_for_business_in_selected_tenant(self):
        response = self.client.post('/api/v1/customers/', {
            'business': self.business.id,
            'customer_type': 'COMPANY',
            'name': 'New Customer',
        }, format='json')

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['tenant'], self.tenant.id)


class TenantResolutionApiTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username='tenant-resolution-user', password='StrongPass123!')
        self.first_tenant = Tenant.objects.create(name='First Tenant', slug='first-tenant')
        self.second_tenant = Tenant.objects.create(name='Second Tenant', slug='second-tenant')
        self.first_business = Business.objects.create(tenant=self.first_tenant, name='First Business')
        self.second_business = Business.objects.create(tenant=self.second_tenant, name='Second Business')
        self.first_customer = Customer.objects.create(
            tenant=self.first_tenant, business=self.first_business, name='First Customer',
        )
        self.second_customer = Customer.objects.create(
            tenant=self.second_tenant, business=self.second_business, name='Second Customer',
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def test_single_tenant_is_resolved_without_header(self):
        TenantMembership.objects.create(user=self.user, tenant=self.first_tenant, role=TenantMembership.ROLE_OWNER)
        response = self.client.get('/api/v1/customers/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual([row['id'] for row in response.data['results']], [self.first_customer.id])

    def test_multiple_tenants_require_explicit_selection(self):
        TenantMembership.objects.create(user=self.user, tenant=self.first_tenant)
        TenantMembership.objects.create(user=self.user, tenant=self.second_tenant)
        response = self.client.get('/api/v1/customers/')
        self.assertEqual(response.status_code, 400)
        self.assertIn('tenant', response.data)

    def test_user_without_tenant_is_rejected(self):
        response = self.client.get('/api/v1/customers/')
        self.assertEqual(response.status_code, 400)
        self.assertIn('tenant', response.data)

    def test_valid_tenant_selection_filters_customer_list(self):
        TenantMembership.objects.create(user=self.user, tenant=self.first_tenant)
        TenantMembership.objects.create(user=self.user, tenant=self.second_tenant)
        response = self.client.get('/api/v1/customers/', HTTP_X_TENANT_ID=self.second_tenant.id)
        self.assertEqual(response.status_code, 200)
        self.assertEqual([row['id'] for row in response.data['results']], [self.second_customer.id])

    def test_invalid_tenant_selection_is_rejected(self):
        TenantMembership.objects.create(user=self.user, tenant=self.first_tenant)
        response = self.client.get('/api/v1/customers/', HTTP_X_TENANT_ID='not-a-number')
        self.assertEqual(response.status_code, 400)
        self.assertIn('tenant', response.data)
        foreign_selection = self.client.get('/api/v1/customers/', HTTP_X_TENANT_ID=self.second_tenant.id)
        self.assertEqual(foreign_selection.status_code, 400)
        self.assertIn('tenant', foreign_selection.data)

    def test_customer_lookup_is_limited_to_selected_tenant(self):
        TenantMembership.objects.create(user=self.user, tenant=self.first_tenant)
        TenantMembership.objects.create(user=self.user, tenant=self.second_tenant)
        response = self.client.get(
            f'/api/v1/customers/?business_id={self.first_business.id}',
            HTTP_X_TENANT_ID=self.second_tenant.id,
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['results'], [])
