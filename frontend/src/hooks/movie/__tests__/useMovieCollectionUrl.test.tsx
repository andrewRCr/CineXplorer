import { act, renderHook } from "@testing-library/react";
import { type ReactNode } from "react";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { expect, it, vi } from "vitest";
import { DEFAULT_BROWSE_PARAMS } from "@/constants/browseDefaults";
import { useMovieCollectionUrl } from "@/hooks/movie/useMovieCollectionUrl";

function renderBrowseUrl(
  initialEntries: string[],
  discardFilterDrafts?: () => void,
) {
  return renderHook(
    () => ({
      ...useMovieCollectionUrl(discardFilterDrafts),
      location: useLocation(),
      navigate: useNavigate(),
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
      ),
    },
  );
}

it("applies both filter updates requested before the router renders", () => {
  const { result } = renderBrowseUrl(["/search?query=alien"]);
  act(() => {
    result.current.handleBrowseParamsChange({ minYear: "2001" });
    result.current.handleBrowseParamsChange((params) => ({
      ...params,
      minRating: "6",
    }));
  });

  expect(result.current.location.search).toBe(
    "?query=alien&minYear=2001&minRating=6",
  );
  expect(result.current.browseParams).toMatchObject({
    minYear: "2001",
    minRating: "6",
  });
});

it("uses the filters restored by Back for subsequent overlapping updates", () => {
  const { result } = renderBrowseUrl([
    "/browse?minYear=1999",
    "/browse?minRating=5",
  ]);
  act(() => {
    result.current.handleBrowseParamsChange({ minRating: "6" });
    result.current.handleBrowseParamsChange({ minYear: "2001" });
    void result.current.navigate(-1);
  });

  expect(result.current.location.search).toBe("?minYear=1999");
  expect(result.current.browseParams.minRating).toBe("");

  act(() => {
    result.current.handleBrowseParamsChange({ maxYear: "2005" });
    result.current.handleBrowseParamsChange({ maxRating: "8" });
  });
  expect(result.current.location.search).toBe(
    "?minYear=1999&maxYear=2005&maxRating=8",
  );
});

it("keeps the history entry restored by Back between two filter callbacks", () => {
  const { result } = renderBrowseUrl([
    "/search?query=alien&minYear=1999",
    "/browse",
  ]);
  act(() => {
    result.current.handleBrowseParamsChange({ minYear: "2001" });
    void result.current.navigate(-1);
    result.current.handleBrowseParamsChange({ minRating: "6" });
  });

  expect(result.current.location.pathname).toBe("/search");
  expect(result.current.location.search).toBe("?query=alien&minYear=1999");
  act(() => void result.current.navigate(1));
  expect(result.current.location.pathname).toBe("/browse");
  expect(result.current.location.search).toBe("?minYear=2001");
});

it("keeps a new navigation to the same URL between filter callbacks", () => {
  const { result } = renderBrowseUrl(["/browse"]);
  act(() => {
    result.current.handleBrowseParamsChange({ minYear: "2001" });
    void result.current.navigate("/browse?minYear=2001");
    result.current.handleBrowseParamsChange({ minRating: "6" });
  });

  expect(result.current.location.search).toBe("?minYear=2001");
});

it("resets drafts on navigation, including Back to the same URL", () => {
  const discardFilterDrafts = vi.fn();
  const { result } = renderBrowseUrl(["/browse"], discardFilterDrafts);

  act(() => result.current.handleBrowseParamsChange({ minYear: "2001" }));
  const filteredLocation = result.current.location;
  expect(discardFilterDrafts).not.toHaveBeenCalled();

  act(() => void result.current.navigate(filteredLocation.search));
  expect(result.current.location.search).toBe(filteredLocation.search);
  expect(discardFilterDrafts).toHaveBeenCalledTimes(1);

  act(() => void result.current.navigate(-1));
  expect(result.current.location.key).toBe(filteredLocation.key);
  expect(discardFilterDrafts).toHaveBeenCalledTimes(2);

  act(
    () =>
      void result.current.navigate(filteredLocation.search, { replace: true }),
  );
  expect(result.current.location.search).toBe(filteredLocation.search);
  expect(discardFilterDrafts).toHaveBeenCalledTimes(3);
});

it("uses the reset as the base for the next update in the same render", () => {
  const { result } = renderBrowseUrl([
    "/search?query=alien&minYear=1999&minRating=5",
  ]);
  act(() => {
    result.current.handleBrowseParamsChange({ minYear: "2001" });
    result.current.handleBrowseParamsChange(DEFAULT_BROWSE_PARAMS);
    result.current.handleBrowseParamsChange({ language: "en" });
  });

  expect(result.current.location.search).toBe("?query=alien&language=en");
  expect(result.current.browseParams).toMatchObject({
    minYear: "",
    minRating: "",
  });
});

it("keeps normalization as a history replacement with the source key", () => {
  const { result } = renderBrowseUrl([
    "/browse",
    "/browse/upcoming?minYear=2001",
  ]);
  const sourceKey = result.current.location.key;
  act(() => {
    result.current.handleBrowseParamsChange({ minYear: "" }, "normalize");
  });

  expect(result.current.location.search).toBe("");
  expect(result.current.location.state).toEqual({ normalizedFrom: sourceKey });
  act(() => void result.current.navigate(-1));
  expect(result.current.location.pathname).toBe("/browse");
});
