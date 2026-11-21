from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils.text import slugify
from uuid import uuid4
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import serializers, status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Tenant, TenantMembership


class TenantSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tenant
        fields = ['id', 'name', 'slug', 'is_active', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']


class TenantViewSet(viewsets.ModelViewSet):
    queryset = Tenant.objects.all()
    serializer_class = TenantSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if self.request.user.is_superuser:
            return Tenant.objects.all()
        return Tenant.objects.filter(memberships__user=self.request.user, memberships__is_active=True).distinct()


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=254)
    password = serializers.CharField(write_only=True)


class LoginView(APIView):
    permission_classes = []

    @method_decorator(csrf_protect)
    def dispatch(self, *args, **kwargs):
        return super().dispatch(*args, **kwargs)

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        identifier = serializer.validated_data['username'].strip()
        username = identifier
        if '@' in identifier:
            matching_users = User.objects.filter(email__iexact=identifier).order_by('pk')
            if matching_users.count() > 1:
                return Response({'detail': 'Invalid username or password.'}, status=status.HTTP_401_UNAUTHORIZED)
            user_record = matching_users.first()
            username = user_record.username if user_record else identifier
        user = authenticate(username=username, password=serializer.validated_data['password'])
        if user is None:
            return Response({'detail': 'Invalid username or password.'}, status=status.HTTP_401_UNAUTHORIZED)

        login(request, user)
        memberships = list(user.tenant_memberships.filter(is_active=True, tenant__is_active=True).select_related('tenant').values('tenant_id', 'tenant__name', 'role'))
        return Response({
            'detail': 'Login successful.',
            'user': {'id': user.id, 'username': user.username, 'email': user.email, 'is_staff': user.is_staff},
            'tenants': memberships,
        })


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        logout(request)
        return Response({'detail': 'Logout successful.'})


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        memberships = list(request.user.tenant_memberships.filter(is_active=True, tenant__is_active=True).select_related('tenant').values('tenant_id', 'tenant__name', 'role'))
        return Response({
            'id': request.user.id,
            'username': request.user.username,
            'email': request.user.email,
            'is_staff': request.user.is_staff,
            'tenants': memberships,
        })


class FounderRegistrationSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=20)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8, max_length=20)


class FounderRegistrationView(APIView):
    permission_classes = []

    @method_decorator(csrf_protect)
    def dispatch(self, *args, **kwargs):
        return super().dispatch(*args, **kwargs)

    def post(self, request):
        serializer = FounderRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        username = serializer.validated_data['username']
        email = serializer.validated_data['email']
        password = serializer.validated_data['password']

        if User.objects.filter(username__iexact=username).exists():
            return Response({'username': ['A user with this username already exists.']}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email__iexact=email).exists():
            return Response({'email': ['A user with this email already exists.']}, status=status.HTTP_400_BAD_REQUEST)

        try:
            User._meta.get_field('username').run_validators(username)
        except ValidationError as exc:
            return Response({'username': list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
        try:
            validate_password(password, user=User(username=username, email=email))
        except ValidationError as exc:
            return Response({'password': list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            user = User.objects.create_user(username=username, email=email, password=password)
            tenant = Tenant.objects.create(
                name=f"{username}'s Workspace",
                slug=f"{slugify(username) or 'workspace'}-{uuid4().hex[:8]}",
            )
            TenantMembership.objects.create(user=user, tenant=tenant, role=TenantMembership.ROLE_OWNER)
            login(request, user)
        memberships = list(user.tenant_memberships.filter(is_active=True, tenant__is_active=True).select_related('tenant').values('tenant_id', 'tenant__name', 'role'))
        return Response({
            'detail': 'Account created.',
            'user': {'id': user.id, 'username': user.username, 'email': user.email, 'is_staff': user.is_staff},
            'tenants': memberships,
        }, status=status.HTTP_201_CREATED)


class WorkspaceSetupSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255)


class WorkspaceSetupView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.tenant_memberships.filter(is_active=True, tenant__is_active=True).exists():
            return Response({'detail': 'Your account already has an active workspace.'}, status=status.HTTP_400_BAD_REQUEST)
        serializer = WorkspaceSetupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        name = serializer.validated_data['name'].strip()
        if not name:
            return Response({'name': ['Workspace name is required.']}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            tenant = Tenant.objects.create(name=name, slug=f"{slugify(name) or 'workspace'}-{uuid4().hex[:8]}")
            TenantMembership.objects.create(user=request.user, tenant=tenant, role=TenantMembership.ROLE_OWNER)
        return Response({'tenant_id': tenant.id, 'tenant__name': tenant.name, 'role': TenantMembership.ROLE_OWNER}, status=status.HTTP_201_CREATED)


class CsrfCookieView(APIView):
    permission_classes = []

    @method_decorator(ensure_csrf_cookie)
    def get(self, request):
        return Response(status=status.HTTP_204_NO_CONTENT)
