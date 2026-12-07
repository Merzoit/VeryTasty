import uuid

from boto3 import client as boto3_client
from django.conf import settings
from django.core.signing import BadSignature, Signer
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import BasePermission
from rest_framework.response import Response


class IsAdminOrStaff(BasePermission):
    def has_permission(self, request, view):
        admin_token = request.headers.get('X-Admin-Token') or request.COOKIES.get('admin_access_token')
        if admin_token:
            try:
                Signer(salt='admin_access_token').unsign_object(admin_token)
                return True
            except (BadSignature, Exception):
                return False
        return bool(getattr(request.user, 'is_staff', False))


@api_view(['POST'])
@authentication_classes([])
@permission_classes([IsAdminOrStaff])
def upload_file(request):
    """Upload a file to S3."""
    file = request.FILES.get('file')
    folder = request.data.get('folder', 'general')

    if not file:
        return Response({'detail': 'Файл не найден'}, status=status.HTTP_400_BAD_REQUEST)

    required = (
        'AWS_S3_ENDPOINT_URL',
        'AWS_S3_ACCESS_KEY_ID',
        'AWS_S3_SECRET_ACCESS_KEY',
        'AWS_STORAGE_BUCKET_NAME',
    )
    missing = [name for name in required if not getattr(settings, name, None)]
    if missing:
        return Response(
            {'detail': 'Хранилище файлов не настроено. Обратитесь к администратору.'},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    try:
        ext = file.name.rsplit('.', 1)[-1] if '.' in file.name else 'bin'
        unique_filename = f'{folder}/{uuid.uuid4().hex}.{ext}'

        s3_client = boto3_client(
            's3',
            endpoint_url=settings.AWS_S3_ENDPOINT_URL,
            aws_access_key_id=settings.AWS_S3_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_S3_SECRET_ACCESS_KEY,
            region_name=getattr(settings, 'AWS_S3_REGION_NAME', None),
        )

        s3_client.put_object(
            Bucket=settings.AWS_STORAGE_BUCKET_NAME,
            Key=unique_filename,
            Body=file.read(),
            ContentType=file.content_type or 'application/octet-stream',
        )

        file_url = f'{settings.AWS_S3_ENDPOINT_URL}/{settings.AWS_STORAGE_BUCKET_NAME}/{unique_filename}'
        return Response(
            {
                'url': file_url,
                'filename': file.name,
                'size': file.size,
            },
            status=status.HTTP_201_CREATED,
        )
    except Exception as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
