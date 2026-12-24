import { Box, Text, VStack, HStack } from "@chakra-ui/react";
import MovieUserScore from "@/components/movie/MovieUserScore";
import { RatingStars } from "@/components/movie/RatingStars";
import { CineXplorerMark, CineXplorerName } from "@/assets/CineXplorerLogo";

/**
 * CineXplorer extensions section - app-specific tokens
 *
 * shows movie-app-specific tokens (ratings, badges, drag-and-drop) and the site's mark
 */
export function CineXplorerExtensionsSection() {
  return (
    <Box
      id="cinexplorer-extensions"
      bg="layer-01"
      p={6}
      borderRadius="md"
      borderWidth="1px"
      borderColor="border-strong-01"
    >
      <Text fontSize="xl" fontWeight="bold" mb={4}>
        CineXplorer Extensions
      </Text>
      <Box
        bg="background"
        p={4}
        borderRadius="md"
        borderWidth="1px"
        borderColor="border-subtle-00"
      >
        <VStack align="stretch" gap={4}>
          {/* compact community scores as shown on film cards */}
          <Box>
            <Text fontSize="sm" fontWeight="bold" mb={2} textAlign="center">
              TMDB community scores on film cards (0–10)
            </Text>
            <HStack gap={2} wrap="wrap" justify="center">
              <MovieUserScore score={8.2} voteCount={1500} />
              <MovieUserScore score={6.5} voteCount={1500} />
              <MovieUserScore score={4.1} voteCount={1500} />
              <MovieUserScore score={6.2} voteCount={4} />
            </HStack>
            <Text fontSize="xs" color="foreground/60" mt={1} textAlign="center">
              From ten votes, the score shows a neutral number and a dot. The
              displayed value sets the dot color: success from 7.5, foreground
              from 5.0 to 7.4, and destructive below 5.0. With fewer votes, the
              card shows a plain dash.
            </Text>
          </Box>

          <Box>
            <Text fontSize="sm" fontWeight="bold" mb={2} textAlign="center">
              User Personal Ratings
            </Text>
            <HStack gap={4} justify="center" align="end">
              <RatingStars rating={1} />
              <RatingStars rating={7} />
              <RatingStars rating={8} size="lg" />
              <RatingStars rating={10} size="lg" />
            </HStack>
            <Text fontSize="xs" color="foreground/60" mt={1} textAlign="center">
              Half a star per rating point: 0.5, 3.5, 4 and 5 earned stars.
              Small and large stars use the active theme's imdb-gold.
            </Text>
          </Box>

          {/* badge token */}
          <Box>
            <Text fontSize="sm" fontWeight="bold" mb={2} textAlign="center">
              Genre Badges
            </Text>
            <HStack gap={2} justify="center">
              <Box
                bg="badge"
                color="on-badge"
                px={3}
                py={1}
                borderRadius="full"
                fontSize="sm"
              >
                Action
              </Box>
              <Box
                bg="badge"
                color="on-badge"
                px={3}
                py={1}
                borderRadius="full"
                fontSize="sm"
              >
                Sci-Fi
              </Box>
            </HStack>
            <Text fontSize="xs" color="foreground/60" mt={1} textAlign="center">
              Neutral labels for genres, tags
            </Text>
          </Box>

          {/* drag and drop tokens */}
          <Box>
            <Text fontSize="sm" fontWeight="bold" mb={2} textAlign="center">
              Drag & Drop States
            </Text>
            <HStack gap={2} justify="center">
              <Box
                bg="drag-active"
                p={2}
                px={3}
                borderRadius="md"
                borderWidth="2px"
                borderColor="info"
                borderStyle="dashed"
                boxShadow="shadow-sm"
              >
                <Text fontSize="xs" fontWeight="medium" color="on-secondary">
                  drag-active
                </Text>
              </Box>
              <Box
                bg="drop-zone"
                p={2}
                px={3}
                borderRadius="md"
                borderWidth="2px"
                borderColor="success"
                borderStyle="dashed"
              >
                <Text fontSize="xs" fontWeight="medium" color="foreground">
                  drop-zone
                </Text>
              </Box>
            </HStack>
            <Text fontSize="xs" color="foreground/60" mt={2} textAlign="center">
              drag-active: secondaryHover bg, on-secondary text, info dashed
              border | drop-zone: muted bg, foreground text, success dashed
              border
            </Text>
          </Box>

          {/* the site's name and mark, with their beam's tokens */}
          <Box>
            <Text fontSize="sm" fontWeight="bold" mb={2} textAlign="center">
              Name and Mark
            </Text>
            <HStack gap={6} wrap="wrap" justify="center" color="foreground">
              <CineXplorerName w="10.125rem" maxW="100%" flexShrink="0" />
              <CineXplorerMark w="7" flexShrink="0" />
              <HStack gap={2}>
                <Box boxSize={6} bg="beam-red" borderRadius="sm" />
                <Box boxSize={6} bg="beam-green" borderRadius="sm" />
                <Box boxSize={6} bg="beam-blue" borderRadius="sm" />
              </HStack>
            </HStack>
            <Text fontSize="xs" color="on-muted" mt={2} textAlign="center">
              beam-red, beam-green and beam-blue: the same in every theme
            </Text>
          </Box>
        </VStack>
      </Box>
      <Text
        fontSize="xs"
        color="foreground/70"
        fontStyle="italic"
        px={2}
        mt={3}
        textAlign="center"
      >
        The film page uses outlined dot chips and a filled neutral chip below
        ten votes. Rating stars and film card marks use the theme’s gold.
      </Text>
    </Box>
  );
}
