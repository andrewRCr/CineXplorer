"""production factories for user-movie services"""

from apps.user_movie_data.services.user_movie_data_service import UserMovieDataService
from apps.user_movie_data.services.user_movie_entry_service import UserMovieEntryService
from apps.user_movie_data.services.user_movie_history_service import UserMovieHistoryService


def get_user_movie_data_service() -> UserMovieDataService:
    return UserMovieDataService()


def get_user_movie_entry_service() -> UserMovieEntryService:
    return UserMovieEntryService()


def get_user_movie_history_service() -> UserMovieHistoryService:
    return UserMovieHistoryService()
