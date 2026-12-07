from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('orders', '0002_alter_request_user')]

    operations = [
        migrations.AddField('request', 'payment_method', models.CharField(default='cash', max_length=10)),
        migrations.AddField('request', 'payment_status', models.CharField(blank=True, default='', max_length=12)),
        migrations.AddField('request', 'checkout_key', models.UUIDField(editable=False, null=True, unique=True)),
        migrations.AddField('request', 'payment_id', models.CharField(editable=False, max_length=64, null=True, unique=True)),
    ]
