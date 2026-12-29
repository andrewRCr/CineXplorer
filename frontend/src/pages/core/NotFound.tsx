import {
  Box,
  Heading,
  Text,
  Button,
  VStack,
  Container,
} from "@chakra-ui/react";
import { useNavigate, useLocation } from "react-router";
import { ROUTES } from "@/constants/routes";
import { pressArea } from "@/theme/touch-target";

const NotFound = () => {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <Container>
      <Box
        minH="60vh"
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        py={8}
      >
        <Heading as="h1" size="4xl" textAlign="center" mb={2}>
          404
        </Heading>

        <Heading as="h2" size="xl" textAlign="center" mb={4}>
          Page not found
        </Heading>

        <Text
          fontSize="lg"
          color="on-muted"
          textAlign="center"
          mb={8}
          maxW="min(500px, 100%)"
          overflowWrap="break-word"
          textWrap="balance"
        >
          The page{" "}
          <Text as="span" fontWeight="semibold" color="foreground">
            {location.pathname}
          </Text>{" "}
          {/* the last two words stay together, so neither ends up alone on the last line */}
          doesn't exist or has been&nbsp;moved.
        </Text>

        {/* at small text the buttons keep their centers 48px apart, for a finger */}
        <VStack gap="max({spacing.4}, calc(48px - ({sizes.11} + {sizes.10}) / 2))">
          <Button
            onClick={() => void navigate(ROUTES.HOME)}
            size="lg"
            css={pressArea()}
          >
            Go to Home
          </Button>

          <Button
            onClick={() => void navigate(-1)}
            variant="ghost"
            size="md"
            css={pressArea()}
          >
            Go back
          </Button>
        </VStack>
      </Box>
    </Container>
  );
};

export default NotFound;
