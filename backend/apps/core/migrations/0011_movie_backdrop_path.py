from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("core", "0010_movie_card_fields")]

    operations = [
        migrations.AddField(
            model_name="movie",
            name="backdrop_path",
            field=models.CharField(blank=True, max_length=255, null=True),
        ),
    ]
