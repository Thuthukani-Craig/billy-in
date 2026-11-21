from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from rest_framework import status

User = get_user_model()


class AuthSessionLifecycleTests(TestCase):
    def setUp(self):
        self.username = 'qa-browser-user'
        self.password = 'StrongPass123!'
        self.user = User.objects.create_user(username=self.username, password=self.password)

    def test_login_creates_session_cookie(self):
        response = self.client.post(
            '/api/v1/auth/login/',
            {'username': self.username, 'password': self.password},
            content_type='application/json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('sessionid', self.client.cookies)
        self.assertEqual(response.json()['user']['username'], self.username)

    def test_invalid_password_is_rejected(self):
        response = self.client.post(
            '/api/v1/auth/login/',
            {'username': self.username, 'password': 'wrong-password'},
            content_type='application/json',
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_rejects_identifiers_longer_than_254_characters(self):
        response = self.client.post(
            '/api/v1/auth/login/',
            {'username': 'u' * 255, 'password': self.password},
            content_type='application/json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('username', response.json())

    def test_login_accepts_email_address(self):
        self.user.email = 'qa@example.test'
        self.user.save(update_fields=['email'])
        response = self.client.post('/api/v1/auth/login/', {
            'username': 'QA@example.test', 'password': self.password,
        }, content_type='application/json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json()['user']['username'], self.username)

    def test_login_accepts_passwords_longer_than_registration_limit(self):
        long_password = 'P' * 256
        self.user.set_password(long_password)
        self.user.save(update_fields=['password'])

        response = self.client.post(
            '/api/v1/auth/login/',
            {'username': self.username, 'password': long_password},
            content_type='application/json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('sessionid', self.client.cookies)

    def test_authenticated_current_user_endpoint_works(self):
        self.client.login(username=self.username, password=self.password)
        response = self.client.get('/api/v1/auth/me/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.json()['username'], self.username)

    def test_logout_invalidates_session(self):
        self.client.login(username=self.username, password=self.password)
        logout_response = self.client.post('/api/v1/auth/logout/')
        self.assertEqual(logout_response.status_code, status.HTTP_200_OK)

        follow_up = self.client.get('/api/v1/auth/me/')
        self.assertEqual(follow_up.status_code, status.HTTP_403_FORBIDDEN)

    def test_protected_business_listing_requires_auth(self):
        response = self.client.get('/api/v1/businesses/')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)


class PublicRegistrationTests(TestCase):
    def test_registration_requires_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        payload = {'username': 'csrf-owner', 'email': 'csrf@example.test', 'password': 'SecurePass489!'}
        blocked = client.post('/api/v1/auth/register/', payload, content_type='application/json')
        self.assertEqual(blocked.status_code, status.HTTP_403_FORBIDDEN)
        client.get('/api/v1/auth/csrf/')
        token = client.cookies['csrftoken'].value
        created = client.post('/api/v1/auth/register/', payload, content_type='application/json', HTTP_X_CSRFTOKEN=token)
        self.assertEqual(created.status_code, status.HTTP_201_CREATED, created.content)

    def test_registration_creates_owner_workspace_and_authenticated_session(self):
        response = self.client.post('/api/v1/auth/register-founder/', {
            'username': 'new-owner', 'email': 'owner@example.test', 'password': 'SecurePass489!'
        }, content_type='application/json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.content)
        self.assertIn('sessionid', self.client.cookies)
        user = User.objects.get(username='new-owner')
        membership = user.tenant_memberships.get()
        self.assertEqual(membership.role, 'owner')
        self.assertEqual(membership.tenant.name, "new-owner's Workspace")
        self.assertFalse(user.is_staff)
        self.assertEqual(self.client.get('/api/v1/auth/me/').status_code, status.HTTP_200_OK)

    def test_registration_rejects_duplicate_username_and_email(self):
        User.objects.create_user(username='taken-user', email='taken@example.test', password='SecurePass489!')
        duplicate_username = self.client.post('/api/v1/auth/register-founder/', {
            'username': 'taken-user', 'email': 'other@example.test', 'password': 'SecurePass489!'
        }, content_type='application/json')
        duplicate_email = self.client.post('/api/v1/auth/register-founder/', {
            'username': 'other-user', 'email': 'TAKEN@example.test', 'password': 'SecurePass489!'
        }, content_type='application/json')
        self.assertEqual(duplicate_username.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('username', duplicate_username.json())
        self.assertEqual(duplicate_email.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', duplicate_email.json())
        additional_account = self.client.post('/api/v1/auth/register/', {
            'username': 'another-user', 'email': 'another@example.test', 'password': 'SecurePass489!'
        }, content_type='application/json')
        self.assertEqual(additional_account.status_code, status.HTTP_201_CREATED, additional_account.content)

    def test_registration_enforces_password_validation(self):
        response = self.client.post('/api/v1/auth/register-founder/', {
            'username': 'new-owner', 'email': 'owner@example.test', 'password': 'short'
        }, content_type='application/json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password', response.json())


class WorkspaceSetupTests(TestCase):
    def test_authenticated_account_without_memberships_can_create_workspace(self):
        user = User.objects.create_user(username='workspace-setup-user', password='SecurePass489!')
        self.client.force_login(user)
        response = self.client.post('/api/v1/auth/create-workspace/', {'name': 'My Workspace'}, content_type='application/json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.content)
        membership = user.tenant_memberships.get()
        self.assertEqual(membership.tenant.name, 'My Workspace')
        self.assertEqual(membership.role, 'owner')

    def test_account_cannot_use_setup_to_join_another_workspace(self):
        from accounts.models import Tenant, TenantMembership

        user = User.objects.create_user(username='already-member', password='SecurePass489!')
        tenant = Tenant.objects.create(name='Existing Workspace', slug='existing-workspace')
        TenantMembership.objects.create(user=user, tenant=tenant, role=TenantMembership.ROLE_OWNER)
        self.client.force_login(user)
        response = self.client.post('/api/v1/auth/create-workspace/', {'name': 'Extra Workspace'}, content_type='application/json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(user.tenant_memberships.count(), 1)

