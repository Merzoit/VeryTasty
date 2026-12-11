from datetime import datetime, time

from django.core.signing import BadSignature, Signer
from django.utils import timezone
from django.db.models import Q
from rest_framework import status, viewsets
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from .models import Promotion
from .serializers import PromotionSerializer


class IsAdminOrStaff(BasePermission):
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


class PromotionViewSet(viewsets.ModelViewSet):
    serializer_class = PromotionSerializer
    permission_classes = [IsAdminOrStaff]
    authentication_classes = []
    lookup_field = 'id'

    def get_queryset(self):
        if _is_admin_request(self.request):
            return Promotion.objects.all()
        now = timezone.localtime()
        start_of_today = timezone.make_aware(
            datetime.combine(now.date(), time.min),
            timezone.get_current_timezone(),
        )
        return Promotion.objects.filter(
            status='active',
        ).filter(
            Q(promotion_type=Promotion.TYPE_ADVERT)
            | Q(start_at__lte=now, end_at__gte=start_of_today),
        )

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
