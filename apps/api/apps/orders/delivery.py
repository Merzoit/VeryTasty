from decimal import Decimal

from rest_framework import serializers, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from apps.auth.admin_auth import get_staff_admin
from .models import DeliverySettings


class DeliveryTierSerializer(serializers.Serializer):
    from_amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    fee = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)


def validate_delivery_tiers(value):
    if len(value) > 30:
        raise serializers.ValidationError('Допустимо не более 30 диапазонов.')
    amounts = [tier['from_amount'] for tier in value]
    if amounts and (amounts[0] != 0 or any(a >= b for a, b in zip(amounts, amounts[1:]))):
        raise serializers.ValidationError('Первый диапазон начинается с 0. Далее суммы должны строго возрастать.')
    return [{key: str(amount) for key, amount in tier.items()} for tier in value]


def calculate_zone_fee(zone, subtotal):
    if zone.free_from is not None and subtotal >= zone.free_from:
        return Decimal('0.00')
    fee = Decimal(str(zone.fee))
    for tier in zone.tiers:
        if subtotal < Decimal(tier['from_amount']):
            break
        fee = Decimal(tier['fee'])
    return fee


class DeliverySettingsSerializer(serializers.ModelSerializer):
    tiers = DeliveryTierSerializer(many=True)
    base_fee = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)
    free_from = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0, allow_null=True)

    class Meta:
        model = DeliverySettings
        fields = ['base_fee', 'free_from', 'tiers']

    def validate_tiers(self, value):
        return validate_delivery_tiers(value)

    def validate(self, value):
        threshold = value.get('free_from')
        tiers = value.get('tiers', [])
        if threshold is not None and threshold > 0 and any(Decimal(tier['from_amount']) >= threshold for tier in tiers):
            raise serializers.ValidationError('Начало платного диапазона должно быть ниже порога бесплатной доставки.')
        return value


def get_delivery_settings():
    settings, _ = DeliverySettings.objects.get_or_create(
        pk=1,
        defaults={'tiers': [{'from_amount': '0.00', 'fee': '500.00'}, {'from_amount': '1000.00', 'fee': '250.00'}]},
    )
    return settings


def calculate_delivery_fee(subtotal, settings=None):
    settings = settings or get_delivery_settings()
    if settings.free_from is not None and subtotal >= settings.free_from:
        return Decimal('0.00')
    fee = settings.base_fee
    for tier in settings.tiers:
        if subtotal < Decimal(tier['from_amount']):
            break
        fee = Decimal(tier['fee'])
    return fee


@api_view(['GET', 'PUT'])
@permission_classes([permissions.AllowAny])
def delivery_settings(request):
    if request.method == 'PUT' and not get_staff_admin(request):
        return Response({'detail': 'Войдите как администратор.'}, status=403)
    settings = get_delivery_settings()
    if request.method == 'PUT':
        serializer = DeliverySettingsSerializer(settings, data=request.data)
        serializer.is_valid(raise_exception=True)
        settings = serializer.save()
    response = Response(DeliverySettingsSerializer(settings).data)
    response['Cache-Control'] = 'no-store'
    return response
