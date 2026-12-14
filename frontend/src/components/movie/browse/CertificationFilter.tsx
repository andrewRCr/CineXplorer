import { Box, CheckboxCard, CheckboxGroup, Flex, Text } from "@chakra-ui/react";
import { CERTIFICATION_OPTIONS } from "@/components/movie/utils/certificationUtils";
import { fieldBorder, fieldHover } from "@/theme/field-fill";

interface CertificationFilterProps {
  selectedCertifications: string[];
  onChange: (certifications: string[]) => void;
}

/**
 * certification filter using CheckboxCard pills
 *
 * visual treatment:
 * - unselected: outline style with muted text
 * - selected: theme selection fill (brass in Marquee) with no inset ring
 *
 * no indicator (checkbox mark) - selection state shown via background color
 *
 * note: NC-17 filter shows disclaimer due to TMDB API limitation - certification
 * filtering matches any release type (theatrical, digital, etc.), not just theatrical.
 * movies with NC-17 uncut/digital versions appear even if theatrical release was R.
 */
const CertificationFilter = ({
  selectedCertifications,
  onChange,
}: CertificationFilterProps) => {
  const showNc17Disclaimer = selectedCertifications.includes("NC-17");

  return (
    <Box>
      {/* checkbox group - no centering, let parent handle layout */}
      <Flex>
        <CheckboxGroup
          value={selectedCertifications}
          onValueChange={(value) => onChange(value)}
        >
          <Text fontSize="sm" fontWeight="medium" mb={0} color="foreground">
            Certification
          </Text>
          <Flex gap={2} wrap="wrap">
            {CERTIFICATION_OPTIONS.map((cert) => {
              const isSelected = selectedCertifications.includes(cert);

              return (
                <CheckboxCard.Root
                  key={cert}
                  value={cert}
                  cursor="pointer"
                  bg={isSelected ? "tertiary" : "field-02"}
                  color={isSelected ? "on-tertiary" : "on-muted"}
                  borderWidth="1px"
                  borderColor={
                    isSelected ? "tertiary" : fieldBorder["field-02"].rest
                  }
                  focusRingColor="ring"
                  _checked={{ borderColor: "tertiary", boxShadow: "none" }}
                  borderRadius="md"
                  px={2}
                  py={1.5}
                  w="auto"
                  flex="0 0 auto"
                  _hover={{
                    borderColor: isSelected ? "tertiary" : "tertiary",
                    bg: isSelected ? "tertiary" : fieldHover("field-02"),
                  }}
                  transition="all 0.15s ease-out"
                >
                  <CheckboxCard.HiddenInput />
                  <CheckboxCard.Control
                    p={0}
                    border="none"
                    bg="transparent"
                    w="auto"
                    minW="0"
                    _hover={{ bg: "transparent" }}
                  >
                    <CheckboxCard.Label
                      fontSize="sm"
                      fontWeight="medium"
                      cursor="pointer"
                      whiteSpace="nowrap"
                    >
                      {cert}
                    </CheckboxCard.Label>
                  </CheckboxCard.Control>
                </CheckboxCard.Root>
              );
            })}
          </Flex>
        </CheckboxGroup>
      </Flex>
      {/* disclaimer constrained to chip row width to prevent layout shift */}
      {showNc17Disclaimer && (
        <Text
          fontSize="xs"
          color="on-muted"
          mt={2}
          fontStyle="italic"
          textAlign="center"
          maxW="240px"
        >
          May include uncut/alternate re-releases
        </Text>
      )}
    </Box>
  );
};

export default CertificationFilter;
