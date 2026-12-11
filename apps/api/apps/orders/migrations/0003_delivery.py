from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('orders', '0002_alter_request_user')]
    operations = [
        migrations.CreateModel(name='DeliverySettings', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('base_fee', models.DecimalField(max_digits=10, decimal_places=2, default=500)),
            ('free_from', models.DecimalField(max_digits=10, decimal_places=2, default=2500, null=True, blank=True)),
            ('tiers', models.JSONField(default=list, blank=True)),
        ]),
        migrations.AddField('request', 'fulfillment', models.CharField(max_length=10, default='pickup')),
        migrations.AddField('request', 'delivery_address', models.CharField(max_length=500, default='', blank=True)),
        migrations.AddField('request', 'delivery_fee', models.DecimalField(max_digits=10, decimal_places=2, default=0)),
    ]
