import { Box, Text, VStack, Spinner } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { pageMotion } from "@/theme/page-motion";
import { HeldPageArea } from "./HeldPageArea";
import { useFadeAfterWait } from "./usePageFade";
import { usePageWait } from "./usePageWait";

interface LoadingContentProps {
  message?: string;
  icon?: ReactNode;
  /** false for a spinner alone, whose words are only announced */
  showMessage?: boolean;
}

const spinnerFade = {
  animation: `fade-in ${pageMotion.pageFade.duration}ms ${pageMotion.pageFade.easing}`,
  _motionReduce: { animation: "none" },
};

/**
 * a waiting page with no placeholders of its own: nothing for the first second, then a spinner with its words, which
 * are announced once. a sign-in provider's logo and words show at once.
 */
const LoadingContent = ({
  message = "Loading...",
  icon,
  showMessage = true,
}: LoadingContentProps) => {
  const fade = useFadeAfterWait();
  const visibility = usePageWait(icon ? undefined : message, fade);

  return (
    <HeldPageArea>
      {(icon || visibility !== "hidden") && (
        <VStack
          gap={icon ? 6 : 4}
          css={visibility === "fade" ? spinnerFade : undefined}
        >
          {/* optional icon/logo */}
          {icon && (
            <Box
              bg="layer-02"
              p={8}
              borderRadius="20px"
              boxShadow="shadow-lg"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              {icon}
            </Box>
          )}

          {/* loading text and spinner */}
          <VStack gap={4}>
            {showMessage && (
              <Text
                fontSize={icon ? "2xl" : "lg"}
                fontWeight={icon ? "600" : "normal"}
                color="foreground"
              >
                {message}
              </Text>
            )}
            <Spinner size="xl" color="tertiary" />
          </VStack>
        </VStack>
      )}
    </HeldPageArea>
  );
};

export default LoadingContent;
