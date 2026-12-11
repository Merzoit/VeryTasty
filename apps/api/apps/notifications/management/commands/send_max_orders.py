from django.core.management.base import BaseCommand

from apps.notifications.max_orders import process_pending


class Command(BaseCommand):
    help = 'Send pending order notifications to the configured MAX recipient.'

    def add_arguments(self, parser):
        parser.add_argument('--limit', type=int, default=20)

    def handle(self, *args, **options):
        processed = process_pending(limit=options['limit'])
        self.stdout.write(f'Processed MAX notifications: {processed}')
