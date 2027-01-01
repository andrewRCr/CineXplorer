import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { MemoryRouter, useLocation } from "react-router";
import type { ReactNode } from "react";
import { useMovieCollectionState } from "@/hooks/movie/useMovieCollectionState";

function renderCollection(address: string, enableUrlSync = true) {
  return renderHook(
    () => ({
      ...useMovieCollectionState({ enableUrlSync }),
      location: useLocation(),
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>
      ),
    },
  );
}

it("applies partial changes to local filters without changing the address", () => {
  const { result } = renderCollection("/browse", false);
  expect(result.current.browseParams.language).toBe("");

  act(() => result.current.onBrowseParamsChange({ genres: [28] }));
  act(() => result.current.onBrowseParamsChange({ language: "en" }));

  expect(result.current.browseParams).toMatchObject({
    genres: [28],
    language: "en",
  });
  expect(result.current.location.search).toBe("");
});

it("reads the language from the address", () => {
  const { result } = renderCollection("/browse?language=fr");
  expect(result.current.browseParams.language).toBe("fr");
});

it.each([
  ["original_title.asc", "ja", "popularity.desc"],
  ["original_title.asc", "fr", "original_title.asc"],
  ["original_title.asc", "", "popularity.desc"],
  ["vote_average.desc", "ja", "vote_average.desc"],
] as const)(
  "changes the sort from %s to the applicable sort when the language becomes %s",
  async (initialSort, language, sortBy) => {
    const { result } = renderCollection(
      `/browse?language=en&sortBy=${initialSort}`,
    );
    expect(result.current.browseParams.sortBy).toBe(initialSort);

    act(() => result.current.onBrowseParamsChange({ language }));

    await waitFor(() => {
      expect(result.current.browseParams).toMatchObject({ language, sortBy });
      const address = new URLSearchParams(result.current.location.search);
      expect(address.get("language")).toBe(language || null);
      expect(address.get("sortBy")).toBe(
        sortBy === "popularity.desc" ? null : sortBy,
      );
    });
  },
);
