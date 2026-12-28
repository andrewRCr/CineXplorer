import {
  Box,
  Heading,
  Text,
  Button,
  VStack,
  Container,
} from "@chakra-ui/react";
import { useNavigate } from "react-router";
import { ROUTES } from "@/constants/routes";
import { pressArea } from "@/theme/touch-target";

const Forbidden = () => {
  const navigate = useNavigate();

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
          403
        </Heading>

        <Heading as="h2" size="xl" textAlign="center" mb={4}>
          Access denied
        </Heading>

        <Text
          fontSize="lg"
          color="on-muted"
          textAlign="center"
          mb={8}
          maxW="500px"
        >
          You don't have permission to access this page. Please sign in with an
          account that has the required permissions.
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
            onClick={() => void navigate(ROUTES.LOGIN)}
            variant="ghost"
            size="md"
            css={pressArea()}
          >
            Sign in
          </Button>
        </VStack>
      </Box>
    </Container>
  );
};

export default Forbidden;
