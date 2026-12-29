import PosterPlaceholder from "@/assets/PosterPlaceholder";
import { TmdbPicture } from "@/components/movie/TmdbPicture";
import type { MovieListItem } from "@/types/movie";

export function FilmPoster({ film }: { film: MovieListItem }) {
  return (
    <TmdbPicture
      src={
        film.poster_path
          ? `https://image.tmdb.org/t/p/w342${film.poster_path}`
          : undefined
      }
      alt={film.title}
      boxProps={{ aspectRatio: 2 / 3, w: "100%", borderRadius: "sm" }}
      fallback={
        <PosterPlaceholder width="100%" height="100%" aria-label={film.title} />
      }
    />
  );
}
