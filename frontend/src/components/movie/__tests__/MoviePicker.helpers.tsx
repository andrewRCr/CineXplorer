import { useState } from "react";
import { apiBaseUrl } from "@/config/baseUrls";
import type { MoviePickerItem } from "@/types/movie";
import { createMockMovieSuggestion } from "@tests/mocks/movieData";
import { MoviePicker } from "../MoviePicker";

export function Probe() {
  const [selected, setSelected] = useState<MoviePickerItem | null>(null);
  return (
    <>
      <MoviePicker onSelect={setSelected} />
      <output aria-label="Chosen film">{JSON.stringify(selected)}</output>
    </>
  );
}

export const endpoint = `${apiBaseUrl}/movies/suggestions`;
// eslint-disable-next-line react-refresh/only-export-components
export const movies = (
  [
    [8, "Alpha", 2024, "/poster-ko.jpg"],
    [2, "Alpine", 2023, "/poster-ba.jpg"],
    [6, "Albatross", 2017, "/poster-so.jpg"],
    [1, "Alibi", 2021, "/poster-ta.jpg"],
    [5, "Alley", 2020, "/poster-mi.jpg"],
    [7, "Albatross Island", 2019, "/poster-ri.jpg"],
    [3, "Alchemy", 2025, "/poster-la.jpg"],
    [4, "Almanac", 2018, "/poster-ne.jpg"],
  ] as const
).map(([tmdb_id, title, year, poster_path]) =>
  createMockMovieSuggestion({
    tmdb_id,
    title,
    year,
    poster_path,
  }),
);
