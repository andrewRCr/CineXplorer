import type { Ref } from "react";
import { Box, Link, Stack } from "@chakra-ui/react";
import { useSearchParams } from "react-router";
import { TextLink } from "@/components/common";
import {
  CollapsibleText,
  type CollapsibleTextHandle,
} from "@/components/core/CollapsibleText";
import {
  BackStepPlace,
  useBackStepLink,
} from "@/components/navigation/useBackStepLink";
import { filmOpeningClick } from "@/components/navigation/filmOpeningNote";
import { detailLinkQuery } from "@/lib/detailLinkQuery";
import { onTouch, pressArea } from "@/theme/touch-target";
import type { PersonDetail } from "@/types/movie";
import { biographyLinks } from "./biographyLinks";

/** a link on its own, with room for its press area under the text above, which is at least 4px clear of it */
const linkAlone = [pressArea(), onTouch({ my: "calc(12px - {spacing.1})" })];

interface CreditLinkProps {
  href: string;
  children: string;
  destination: string;
  /** outside running text, where a link is at least 24px tall */
  alone?: boolean;
}

function CreditLink({
  href,
  children,
  destination,
  alone = false,
}: CreditLinkProps) {
  return (
    <Link
      display={alone ? "inline-flex" : "inline"}
      minH={alone ? "24px" : undefined}
      css={alone ? linkAlone : undefined}
      variant="underline"
      color="on-muted"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${children}, opens ${destination} in a new tab`}
    >
      {children}
    </Link>
  );
}

function WikipediaCredit({
  name,
  credit,
}: {
  name: string;
  credit: NonNullable<PersonDetail["wikipedia"]>;
}) {
  const { article, license_version: license } = credit;
  const wikipediaUrl = article
    ? `https://en.wikipedia.org/wiki/${encodeURIComponent(article)}`
    : `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(name)}`;

  return (
    <span>
      From{" "}
      <CreditLink
        href={wikipediaUrl}
        destination={article ? "the Wikipedia article" : "Wikipedia search"}
      >
        Wikipedia
      </CreditLink>
      ,{" "}
      <CreditLink
        href={`https://creativecommons.org/licenses/by-sa/${license}/`}
        destination={`the CC BY-SA ${license} license`}
      >
        CC BY-SA
      </CreditLink>
    </span>
  );
}

function FilmTitle({ film }: { film: PersonDetail["films"][number] }) {
  const [searchParams] = useSearchParams();
  const to = `/movie/${film.tmdb_id}${detailLinkQuery(searchParams)}`;
  const stepLink = useBackStepLink(to, film.tmdb_id);
  const noteOpening = filmOpeningClick(film);
  return (
    <TextLink
      to={to}
      {...stepLink}
      onClick={(event) => {
        noteOpening(event);
        stepLink?.onClick(event);
      }}
      color="inherit"
      display="inline"
      _hover={{ color: "inherit" }}
    >
      {film.title}
    </TextLink>
  );
}

function LinkedBiography({
  biography,
  films,
}: Pick<PersonDetail, "biography" | "films">) {
  return (
    <BackStepPlace value="biography">
      {biographyLinks(biography, films).map((part) =>
        part.type === "film" ? (
          <FilmTitle key={part.film.tmdb_id} film={part.film} />
        ) : (
          part.text
        ),
      )}
    </BackStepPlace>
  );
}

export function Biography({
  person,
  textRef,
}: {
  person: PersonDetail;
  textRef?: Ref<CollapsibleTextHandle>;
}) {
  const { biography, films, id, name, wikipedia } = person;
  const tmdb = (
    <CreditLink
      href={`https://www.themoviedb.org/person/${id}`}
      destination="TMDB"
      alone={!biography.trim() || !wikipedia}
    >
      More on TMDB
    </CreditLink>
  );

  // the span keeps the link as wide as its text
  if (!biography.trim()) return <span>{tmdb}</span>;

  return (
    <Stack gap="2" overflowWrap="anywhere">
      <CollapsibleText
        ref={textRef}
        text={biography}
        linkedText={<LinkedBiography biography={biography} films={films} />}
        preserveLineBreaks
        actions={
          <Box ms="auto" textAlign="end" fontSize="sm" color="on-muted">
            {wikipedia && (
              <>
                <WikipediaCredit name={name} credit={wikipedia} />{" "}
                <span aria-hidden="true">·</span>{" "}
              </>
            )}
            {tmdb}
          </Box>
        }
      />
    </Stack>
  );
}
