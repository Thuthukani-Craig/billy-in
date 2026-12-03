from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ('documents', '0004_document_design_profiles'),
    ]

    operations = [
        migrations.AddField(
            model_name='document',
            name='source_document',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='converted_documents', to='documents.document'),
        ),
    ]
