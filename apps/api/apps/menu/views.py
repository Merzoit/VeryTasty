from django.core.signing import BadSignature, Signer
from django.db.models import ProtectedError
from rest_framework import status, viewsets
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from .models import Category, MenuItem
from .serializers import CategorySerializer, MenuItemSerializer


class IsAdminOrStaff(BasePermission):
    """Read is public. Write requires a valid admin token or staff session."""

    def has_permission(self, request, view):
        if request.method in ('GET', 'HEAD', 'OPTIONS'):
            return True

        admin_token = request.headers.get('X-Admin-Token') or request.COOKIES.get('admin_access_token')
        if admin_token:
            try:
                Signer(salt='admin_access_token').unsign_object(admin_token)
                return True
            except (BadSignature, Exception):
                return False

        return bool(getattr(request.user, 'is_staff', False))


def _is_admin_request(request) -> bool:
    if getattr(request.user, 'is_staff', False):
        return True
    return bool(request.headers.get('X-Admin-Token') or request.COOKIES.get('admin_access_token'))


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrStaff]
    authentication_classes = []
    lookup_field = 'id'

    def get_queryset(self):
        if _is_admin_request(self.request):
            return Category.objects.all()
        return Category.objects.filter(is_active=True)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MenuItemViewSet(viewsets.ModelViewSet):
    serializer_class = MenuItemSerializer
    permission_classes = [IsAdminOrStaff]
    authentication_classes = []
    lookup_field = 'id'

    def get_queryset(self):
        if _is_admin_request(self.request):
            return MenuItem.objects.all().prefetch_related('categories')
        return MenuItem.objects.filter(is_active=True).prefetch_related('categories')

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        try:
            self.perform_destroy(instance)
        except ProtectedError:
            return Response(
                {'detail': 'Нельзя удалить блюдо: оно используется в заказах'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)
