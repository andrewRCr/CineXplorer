/* eslint-disable react-refresh/only-export-components -- These fixtures are used only in tests. */
import { useRef, useState } from "react";
import { useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/core/chakra/toaster";
import { beginUserChange } from "@/lib/session";
import { useEntryDialog } from "@/hooks/movie/useEntryDialog";

export const film = {
  tmdbId: 1,
  title: "Test film",
  year: "2024",
  posterPath: null,
};
export const entry = {
  id: 7,
  tmdb_id: 1,
  watched_on: "2026-11-01",
  rating: 7,
  review: "A viewing",
  rewatch: false,
};
export function Opener({
  edit = false,
  unmount = false,
  dateOn = true,
  picker = false,
  filmChangeable = false,
  preferReturnFocus = false,
}: {
  edit?: boolean;
  unmount?: boolean;
  dateOn?: boolean;
  picker?: boolean;
  filmChangeable?: boolean;
  preferReturnFocus?: boolean;
}) {
  const { open } = useEntryDialog();
  const client = useQueryClient();
  const [visible, setVisible] = useState(true);
  const fallback = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  return (
    <>
      <output aria-label="Current location">
        {location.pathname}
        {location.search}
      </output>
      <button ref={fallback}>Surviving control</button>
      <button onClick={() => beginUserChange(client)}>Change user</button>
      <Toaster />
      {visible && (
        <button
          onClick={() => {
            open({
              film: picker ? undefined : film,
              dateOn,
              filmChangeable,
              entry: edit ? entry : undefined,
              returnFocus: () => fallback.current,
              preferReturnFocus,
            });
            if (unmount) setVisible(false);
          }}
        >
          Open entry
        </button>
      )}
    </>
  );
}

export function freshEntry() {
  return {
    ...entry,
    watched_on: new Date().toLocaleDateString("en-CA"),
    rating: null,
    review: null,
  };
}
