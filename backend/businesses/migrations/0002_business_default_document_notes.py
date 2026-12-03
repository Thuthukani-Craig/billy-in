from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('businesses', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='business',
            name='default_document_notes',
            field=models.TextField(blank=True),
        ),
    ]
