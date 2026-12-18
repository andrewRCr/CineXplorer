from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("user_movie_data", "0006_usermoviedata_favorite_rank_and_more")]

    operations = [
        migrations.AddField(
            model_name="usermovieentry",
            name="draft_id",
            field=models.UUIDField(blank=True, null=True),
        ),
        migrations.AddConstraint(
            model_name="usermovieentry",
            constraint=models.UniqueConstraint(
                fields=("record", "draft_id"), name="user_movie_entry_record_draft"
            ),
        ),
    ]
