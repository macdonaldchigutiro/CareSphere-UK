from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("care_providers", "0007_alter_staffmember_role")]
    operations = [
        migrations.CreateModel(
            name="Settlement",
            fields=[
                ("os_id", models.CharField(max_length=80, primary_key=True, serialize=False)),
                ("name", models.CharField(max_length=255, db_index=True)),
                ("name_key", models.CharField(max_length=255, db_index=True)),
                ("settlement_type", models.CharField(max_length=80)),
                ("postcode_district", models.CharField(max_length=12, blank=True)),
                ("local_authority", models.CharField(max_length=255, blank=True)),
                ("latitude", models.FloatField()),
                ("longitude", models.FloatField()),
            ],
        ),
    ]
