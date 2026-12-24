import { Badge, Box, VisuallyHidden } from "@chakra-ui/react";
import React from "react";

/** fewer TMDB votes than this and the chip stays neutral, without a score dot */
const SCORE_DISPLAY_MIN_VOTES = 10;

type ScoreTier = "success" | "foreground" | "destructive";

interface MovieUserScoreProps {
  /** TMDB vote_average (0-10 scale) */
  score: number | null | undefined;
  /** TMDB vote_count; a missing count reads as no votes */
  voteCount: number | null | undefined;
  /** "compact" for cards, "detailed" for the detail page */
  presentation?: "compact" | "detailed";
}

interface ScoreChipProps {
  tier?: ScoreTier;
  label: string;
  title: string;
}

/** color marks the score through a decorative dot; the number stays neutral */
function ScoreChip({
  tier,
  label,
  title,
  detailed,
}: ScoreChipProps & { detailed: boolean }) {
  const filled = detailed && !tier;
  const outlined = detailed && !!tier;
  return (
    <Badge
      variant="neutral"
      bg={filled ? "badge" : "transparent"}
      color={filled ? "on-badge" : "foreground"}
      borderWidth={outlined ? "1px" : "0"}
      borderStyle="solid"
      borderColor={outlined ? "border-subtle-01" : undefined}
      boxShadow="none"
      gap={1}
      // a card's text block has a fixed height, so the score there keeps its size whatever the browser's text size
      fontSize={detailed ? "xs" : "12px"}
      fontFamily="body"
      paddingX={detailed ? 1 : 0}
      title={title}
    >
      {tier && (
        <Box
          as="span"
          aria-hidden="true"
          bg={tier}
          boxSize="8px"
          borderRadius="full"
          flexShrink={0}
        />
      )}
      <VisuallyHidden>{title}: </VisuallyHidden>
      {label}
    </Badge>
  );
}

function scoreTier(value: number, goodThreshold: number): ScoreTier {
  if (value >= goodThreshold) return "success";
  if (value < 5) return "destructive";
  return "foreground";
}

const MovieUserScore: React.FC<MovieUserScoreProps> = ({
  score,
  voteCount,
  presentation = "compact",
}) => {
  const isDetailed = presentation === "detailed";
  const getTmdbChip = (): ScoreChipProps => {
    if (score == null || !voteCount) {
      return {
        label: isDetailed ? "Not yet rated" : "—",
        title: "No TMDB votes yet",
      };
    }
    if (voteCount < SCORE_DISPLAY_MIN_VOTES) {
      return isDetailed
        ? {
            label: `${score.toFixed(1)} · ${voteCount} ${voteCount === 1 ? "vote" : "votes"}`,
            title: "TMDB rating",
          }
        : {
            label: "—",
            title: `Fewer than ${SCORE_DISPLAY_MIN_VOTES} TMDB votes`,
          };
    }
    const label = score.toFixed(1);
    return { tier: scoreTier(Number(label), 7.5), label, title: "TMDB rating" };
  };

  return <ScoreChip {...getTmdbChip()} detailed={isDetailed} />;
};

export default MovieUserScore;
