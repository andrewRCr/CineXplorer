import { Box, Link, Stack } from "@chakra-ui/react";
import { CollapsibleText } from "@/components/core/CollapsibleText";
import type { PersonDetail } from "@/types/movie";

interface CreditLinkProps {
  href: string;
  children: string;
  destination: string;
}

function CreditLink({ href, children, destination }: CreditLinkProps) {
  return (
    <Link
      display="inline"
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

export function Biography({ person }: { person: PersonDetail }) {
  const { biography, id, name, wikipedia } = person;
  const tmdb = (
    <CreditLink
      href={`https://www.themoviedb.org/person/${id}`}
      destination="TMDB"
    >
      More on TMDB
    </CreditLink>
  );

  // the span keeps the link as wide as its text
  if (!biography.trim()) return <span>{tmdb}</span>;

  return (
    <Stack gap="2" overflowWrap="anywhere">
      <CollapsibleText
        text={biography}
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
