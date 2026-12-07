"""
Management command to create a staff user for admin panel access.

Usage:
    python manage.py create_staff_user --username admin --password password123 --email admin@example.com
"""
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User


class Command(BaseCommand):
    help = 'Create a staff user for admin panel access'

    def add_arguments(self, parser):
        parser.add_argument('--username', type=str, help='Username')
        parser.add_argument('--password', type=str, help='Password')
        parser.add_argument('--email', type=str, help='Email (optional)')

    def handle(self, *args, **options):
        username = options['username']
        password = options['password']
        email = options.get('email', '')

        if User.objects.filter(username=username).exists():
            self.stdout.write(
                self.style.WARNING(f'User "{username}" already exists')
            )
            return

        user = User.objects.create_user(
            username=username,
            password=password,
            email=email,
            is_staff=True,
        )

        self.stdout.write(
            self.style.SUCCESS(
                f'Successfully created staff user "{username}"\n'
                f'Username: {username}\n'
                f'Password: {password}\n\n'
                f'You can now login at http://localhost:3000/admin/login'
            )
        )
