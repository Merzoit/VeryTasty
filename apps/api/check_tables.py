import django
import os

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'api.settings.local')
django.setup()

from django.db import connection

cursor = connection.cursor()
cursor.execute("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'")
tables = cursor.fetchall()

print("\n=== Database Tables ===\n")
for table in tables:
    print(f"  - {table[0]}")

print(f"\nTotal: {len(tables)} tables\n")
