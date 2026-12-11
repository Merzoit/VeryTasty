from datetime import datetime
from zoneinfo import ZoneInfo

from rest_framework import serializers

from .models import PromoCode, Promotion

MOSCOW = ZoneInfo('Europe/Moscow')


def _parse_admin_datetime(value, *, end_of_day: bool = False):
    if not isinstance(value, str) or not value.strip():
        return value
    raw = value.strip()
    if raw.endswith('Z') or (len(raw) > 10 and '+' in raw[10:]):
        return value
    if 'T' in raw and len(raw) == 16:
        raw += ':00'
    try:
        parsed = datetime.fromisoformat(raw)
    except ValueError:
        return value
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=MOSCOW)
    if end_of_day and parsed.hour == 0 and parsed.minute == 0 and parsed.second == 0:
        parsed = parsed.replace(hour=23, minute=59, second=59)
    return parsed.isoformat()


class PromoCodeSerializer(serializers.ModelSerializer):
    class Meta:
        model = PromoCode
        fields = ['id', 'code', 'max_uses', 'used_count', 'expires_at']


class PromotionSerializer(serializers.ModelSerializer):
    promo_codes = PromoCodeSerializer(many=True, read_only=True)

    class Meta:
        model = Promotion
        fields = [
            'id', 'title', 'description', 'image_url', 'promotion_type',
            'discount_value', 'start_at', 'end_at', 'status', 'audience_type',
            'promo_codes',
        ]

    def to_internal_value(self, data):
        data = data.copy() if hasattr(data, 'copy') else dict(data)
        promotion_type = data.get('promotion_type', getattr(self.instance, 'promotion_type', None))
        if promotion_type == Promotion.TYPE_ADVERT:
            data.update(discount_value=None, start_at=None, end_at=None)
        if 'discount_value' in data and data['discount_value'] not in (None, ''):
            try:
                data['discount_value'] = float(data['discount_value'])
            except (ValueError, TypeError):
                pass
        if 'start_at' in data:
            data['start_at'] = _parse_admin_datetime(data.get('start_at'))
        if 'end_at' in data:
            data['end_at'] = _parse_admin_datetime(data.get('end_at'), end_of_day=True)
        return super().to_internal_value(data)

    def validate(self, attrs):
        promotion_type = attrs.get('promotion_type', getattr(self.instance, 'promotion_type', None))
        if promotion_type == Promotion.TYPE_ADVERT:
            attrs.update(discount_value=None, start_at=None, end_at=None)
        else:
            errors = {}
            for field in ('discount_value', 'start_at', 'end_at'):
                value = attrs.get(field, getattr(self.instance, field, None))
                if value is None:
                    errors[field] = 'Обязательное поле для скидочной акции.'
            if errors:
                raise serializers.ValidationError(errors)
        return attrs
