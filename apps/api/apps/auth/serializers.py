from rest_framework import serializers

from apps.users.models import User

from .phone import normalize_phone


class OTPRequestSerializer(serializers.Serializer):
    """Serializer for OTP request: phone number."""

    phone = serializers.CharField(max_length=20)
    device_info = serializers.CharField(
        required=False,
        allow_blank=True,
        default='',
    )

    def validate_phone(self, value: str) -> str:
        try:
            return normalize_phone(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc


class OTPVerifySerializer(serializers.Serializer):
    """Serializer for OTP verification: phone + code."""

    phone = serializers.CharField(max_length=20)
    otp_code = serializers.CharField(max_length=10)
    device_info = serializers.CharField(
        required=False,
        allow_blank=True,
        default='',
    )

    def validate_phone(self, value: str) -> str:
        try:
            return normalize_phone(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def validate_otp_code(self, value: str) -> str:
        digits = ''.join(ch for ch in value if ch.isdigit())
        if len(digits) != 6:
            raise serializers.ValidationError('Код должен состоять из 6 цифр')
        return digits


class TokenRefreshSerializer(serializers.Serializer):
    """Serializer for token refresh."""

    refresh_token = serializers.CharField()


class LogoutSerializer(serializers.Serializer):
    """Serializer for logout."""

    refresh_token = serializers.CharField()


class UserMeSerializer(serializers.ModelSerializer):
    """Serializer for current user profile."""

    phone = serializers.CharField(source='contact_phone', read_only=True)

    class Meta:
        model = User
        fields = [
            'id',
            'phone',
            'name',
            'birth_date',
            'status',
            'marketing_consent',
            'created_at',
        ]
        read_only_fields = ['id', 'phone', 'status', 'created_at']


class UserUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating user profile."""

    birth_date = serializers.DateField(required=False, allow_null=True)

    class Meta:
        model = User
        fields = ['name', 'birth_date', 'marketing_consent']

    def validate_birth_date(self, value):
        if value is None:
            return value
        from django.utils import timezone
        today = timezone.localdate()
        if value > today:
            raise serializers.ValidationError('Дата рождения не может быть в будущем')
        if value.year < 1900:
            raise serializers.ValidationError('Укажите корректную дату рождения')
        return value
