from decimal import Decimal

from rest_framework import permissions, serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.decorators import throttle_classes
from rest_framework.throttling import AnonRateThrottle

from apps.auth.admin_auth import get_staff_admin
from .models import DeliveryZone
from .address_lookup import suggest_addresses, confirm_address, read_confirmed_address
from .delivery import DeliveryTierSerializer, validate_delivery_tiers, calculate_zone_fee


class AddressThrottle(AnonRateThrottle):
    scope = 'delivery_addresses'
    rate = '60/min'

    def get_ident(self, request):
        remote = request.META.get('REMOTE_ADDR', '')
        if remote in ('127.0.0.1', '::1'):
            # Nginx overwrites X-Real-IP; do not trust a client-supplied X-Forwarded-For.
            return request.META.get('HTTP_X_REAL_IP') or remote
        return remote


def resolve_delivery_zone(address, *, lock=False):
    region = address.get('region')
    if region == '77':
        district = address.get('district')
        if not district:
            raise serializers.ValidationError({'address': 'Не удалось определить район Москвы. Уточните адрес дома.'})
        candidates = [('district', district)]
    elif region == '50':
        candidates = [('locality', address.get('settlement')), ('locality', address.get('city'))]
        if not any(name for _, name in candidates):
            raise serializers.ValidationError({'address': 'Не удалось определить населённый пункт. Уточните адрес.'})
    else:
        return None
    zones = DeliveryZone.objects.select_for_update() if lock else DeliveryZone.objects.all()
    for kind, name in candidates:
        if not name:
            continue
        zone = zones.filter(kind=kind, name_key=DeliveryZone.normalize_name(name)).first()
        if zone:
            # An explicitly disabled, more specific zone must not fall back to a parent city.
            return zone if zone.is_active else None
    return None


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([AddressThrottle])
def address_suggestions(request):
    query = serializers.CharField(min_length=3, max_length=300).run_validation(request.data.get('query'))
    response = Response({'suggestions': suggest_addresses(query)})
    response['Cache-Control'] = 'no-store'
    return response


@api_view(['POST'])
@permission_classes([permissions.AllowAny])
@throttle_classes([AddressThrottle])
def quote_delivery(request):
    from .services import preview_order_subtotal

    subtotal = preview_order_subtotal(request.data.get('items', []), request.data.get('promotion_id'))
    if request.data.get('address_token'):
        token = request.data['address_token']
        address = read_confirmed_address(token)
        address['address_token'] = token
    else:
        token = serializers.CharField(max_length=4000).run_validation(request.data.get('suggestion_token'))
        address = confirm_address(token)
    zone = resolve_delivery_zone(address)
    response = Response({
        'address': address['address'], 'address_token': address['address_token'],
        'available': zone is not None, 'fee': str(calculate_zone_fee(zone, subtotal)) if zone else None,
        'subtotal': str(subtotal),
        'zone_name': zone.name if zone else None,
        'message': '' if zone else 'К сожалению, мы не доставляем в эту зону. Вы можете выбрать самовывоз.',
    })
    response['Cache-Control'] = 'no-store'
    return response


class DeliveryZoneSerializer(serializers.ModelSerializer):
    fee = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    tiers = DeliveryTierSerializer(many=True, required=False)
    free_from = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0, allow_null=True, required=False)

    def validate_tiers(self, value):
        return validate_delivery_tiers(value)

    class Meta:
        model = DeliveryZone
        fields = ['id', 'name', 'kind', 'fee', 'is_active', 'tiers', 'free_from']
        validators = []

    def validate(self, attrs):
        tiers = attrs.get('tiers', self.instance.tiers if self.instance else [])
        threshold = attrs.get('free_from', self.instance.free_from if self.instance else None)
        if threshold is not None and any(Decimal(tier['from_amount']) >= threshold for tier in tiers):
            raise serializers.ValidationError({'free_from': 'Порог бесплатной доставки должен быть выше начала последнего диапазона.'})
        name = attrs.get('name', self.instance.name if self.instance else '').strip()
        kind = attrs.get('kind', self.instance.kind if self.instance else 'locality')
        if kind == 'locality' and DeliveryZone.normalize_name(name) == 'москва':
            raise serializers.ValidationError({'name': 'Для Москвы добавляйте отдельные районы, а не весь город.'})
        matches = DeliveryZone.objects.filter(name_key=DeliveryZone.normalize_name(name), kind=kind)
        if self.instance:
            matches = matches.exclude(pk=self.instance.pk)
        if matches.exists():
            raise serializers.ValidationError({'name': 'Такая зона уже добавлена.'})
        attrs['name'] = name
        return attrs


@api_view(['GET', 'POST'])
@permission_classes([permissions.AllowAny])
def delivery_zones(request):
    staff = get_staff_admin(request)
    if request.method == 'POST':
        if not staff:
            return Response({'detail': 'Войдите как администратор.'}, status=403)
        serializer = DeliveryZoneSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=201)
    zones = DeliveryZone.objects.all()
    if not staff:
        zones = zones.filter(is_active=True)
    response = Response(DeliveryZoneSerializer(zones, many=True).data)
    response['Cache-Control'] = 'no-store'
    return response


@api_view(['PATCH'])
@permission_classes([permissions.AllowAny])
def update_delivery_zone(request, pk):
    if not get_staff_admin(request):
        return Response({'detail': 'Войдите как администратор.'}, status=403)
    from django.shortcuts import get_object_or_404

    zone = get_object_or_404(DeliveryZone, pk=pk)
    serializer = DeliveryZoneSerializer(zone, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)
