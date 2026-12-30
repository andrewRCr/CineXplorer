import { Box, Text, VStack, HStack } from "@chakra-ui/react";

/**
 * opacity system section - semantic token transparency
 *
 * demonstrates the opacity modifier system that allows any semantic token
 * to use transparency with `/opacity` syntax (e.g., `primary/80` = 80% opacity).
 *
 * button recipes use dedicated roles for palette-specific interaction colors
 */
export function OpacitySystemSection() {
  return (
    <Box
      id="opacity-system"
      bg="layer-01"
      p={6}
      borderRadius="md"
      borderWidth="1px"
      borderColor="border-strong-01"
    >
      <Text fontSize="xl" fontWeight="bold" mb={4}>
        Opacity System
      </Text>
      <VStack align="stretch" gap={6}>
        {/* introduction */}
        <Box>
          <Text fontSize="sm" color="on-muted">
            The opacity system allows any semantic token to use transparency
            with <code>/opacity</code> syntax (e.g., <code>primary/80</code> =
            80% opacity). Use dedicated colors for button and layer states.
            Palettes can adjust those colors to keep labels readable.
          </Text>
        </Box>

        {/* recipe and layer opacity examples */}
        <Box
          bg="muted"
          p={4}
          borderRadius="md"
          borderWidth="1px"
          borderColor="border-subtle-02"
        >
          <Text fontSize="sm" fontWeight="semibold" mb={3} color="foreground">
            Interaction Fill Examples
          </Text>
          <VStack align="stretch" gap={3}>
            {/* outline button fills */}
            <Box>
              <Text fontSize="xs" fontWeight="bold" color="foreground" mb={1}>
                Outline button fills
              </Text>
              <VStack align="stretch" gap={1} pl={2}>
                <HStack justify="space-between">
                  <Text fontSize="xs" color="on-muted">
                    Hover
                  </Text>
                  <Text fontSize="xs" color="on-muted" fontFamily="mono">
                    primary/8
                  </Text>
                </HStack>
                <HStack justify="space-between">
                  <Text fontSize="xs" color="on-muted">
                    Active
                  </Text>
                  <Text fontSize="xs" color="on-muted" fontFamily="mono">
                    primary/12
                  </Text>
                </HStack>
              </VStack>
            </Box>

            {/* default layer derivation */}
            <Box>
              <Text fontSize="xs" fontWeight="bold" color="foreground" mb={1}>
                Default layer derivation
              </Text>
              <VStack align="stretch" gap={1} pl={2}>
                <HStack justify="space-between">
                  <Text fontSize="xs" color="on-muted">
                    12% overlay on hover
                  </Text>
                  <Text fontSize="xs" color="on-muted" fontFamily="mono">
                    layer-hover-01
                  </Text>
                </HStack>
                <HStack justify="space-between">
                  <Text fontSize="xs" color="on-muted">
                    16% overlay on selection or press
                  </Text>
                  <Text fontSize="xs" color="on-muted" fontFamily="mono">
                    layer-selected-01, layer-active-01
                  </Text>
                </HStack>
              </VStack>
            </Box>

            {/* other values */}
            <Box>
              <Text fontSize="xs" fontWeight="bold" color="foreground" mb={1}>
                Other opacity examples
              </Text>
              <VStack align="stretch" gap={1} pl={2}>
                <HStack justify="space-between">
                  <Text fontSize="xs" color="on-muted">
                    30% foreground tint
                  </Text>
                  <Text fontSize="xs" color="on-muted" fontFamily="mono">
                    foreground/30
                  </Text>
                </HStack>
                <HStack justify="space-between">
                  <Text fontSize="xs" color="on-muted">
                    38% opacity for disabled radio controls
                  </Text>
                  <Text fontSize="xs" color="on-muted" fontFamily="mono">
                    opacity: 0.38
                  </Text>
                </HStack>
              </VStack>
            </Box>
          </VStack>
        </Box>

        {/* common background opacities */}
        <Box
          bg="muted"
          p={4}
          borderRadius="md"
          borderWidth="1px"
          borderColor="border-subtle-02"
        >
          <Text fontSize="sm" fontWeight="semibold" mb={3} color="foreground">
            Common Background Opacities
          </Text>
          <VStack align="stretch" gap={2}>
            <HStack justify="space-between">
              <Text fontSize="xs" color="on-muted">
                <strong>10%, 20%, 30%</strong> - Alert backgrounds
              </Text>
              <Text fontSize="xs" color="on-muted" fontFamily="mono">
                success/10, warning/20
              </Text>
            </HStack>
            <HStack justify="space-between">
              <Text fontSize="xs" color="on-muted">
                <strong>50%, 80%</strong> - Semi-transparent overlays
              </Text>
              <Text fontSize="xs" color="on-muted" fontFamily="mono">
                background/80
              </Text>
            </HStack>
          </VStack>
        </Box>

        {/* syntax demonstrations */}
        <Box>
          <Text fontSize="md" fontWeight="semibold" mb={3}>
            Syntax Demonstrations
          </Text>
          <Text fontSize="sm" color="on-muted" mb={4}>
            These swatches show literal opacity modifiers. For interaction
            states, use the recipe or a dedicated role such as{" "}
            <code>layer-hover-01</code> or <code>primary-hover</code>.
          </Text>

          <VStack align="stretch" gap={4}>
            {/* primary tint examples */}
            <Box>
              <Text fontSize="sm" fontWeight="bold" mb={2}>
                Primary Tint Examples
              </Text>
              <HStack gap={2} wrap="wrap">
                {[100, 16, 12, 8].map((opacity) => (
                  <Box
                    key={opacity}
                    bg={`primary/${opacity}`}
                    p={4}
                    borderWidth="1px"
                    borderColor="border-subtle-02"
                    minW="130px"
                  >
                    <Text
                      color={opacity === 100 ? "on-primary" : "foreground"}
                      fontSize="sm"
                    >
                      primary/{opacity}
                    </Text>
                  </Box>
                ))}
              </HStack>
              <Text fontSize="xs" color="foreground/60" mt={2}>
                Primary at full opacity with 16%, 12%, and 8% tints
              </Text>
            </Box>

            {/* tertiary tint examples */}
            <Box>
              <Text fontSize="sm" fontWeight="bold" mb={2}>
                Tertiary Tint Examples
              </Text>
              <HStack gap={2} wrap="wrap">
                {[100, 12, 8].map((opacity) => (
                  <Box
                    key={opacity}
                    bg={`tertiary/${opacity}`}
                    p={4}
                    borderWidth="1px"
                    borderColor="border-subtle-02"
                    minW="130px"
                  >
                    <Text
                      color={opacity === 100 ? "on-tertiary" : "foreground"}
                      fontSize="sm"
                    >
                      tertiary/{opacity}
                    </Text>
                  </Box>
                ))}
              </HStack>
              <Text fontSize="xs" color="foreground/60" mt={2}>
                The ghost recipe uses the 8% tertiary tint on hover.
              </Text>
            </Box>

            {/* foreground with overlay values */}
            <Box>
              <Text fontSize="sm" fontWeight="bold" mb={2}>
                Foreground Token (Overlays & Text)
              </Text>
              <Box
                bg="background"
                p={4}
                borderWidth="1px"
                borderColor="border-strong-01"
              >
                <VStack align="start" gap={2}>
                  {[100, 80, 30, 16, 12].map((opacity) => (
                    <Text key={opacity} color={`foreground/${opacity}`}>
                      foreground/{opacity} -{" "}
                      {opacity === 30
                        ? "backdrop overlay"
                        : opacity === 16 || opacity === 12
                          ? "layer interaction"
                          : opacity === 80
                            ? "secondary text"
                            : "primary text"}
                    </Text>
                  ))}
                </VStack>
              </Box>
              <Text fontSize="xs" color="foreground/60" mt={2}>
                The default layer derivation uses 12% for hover and 16% for
                selection and press.
              </Text>
            </Box>

            {/* border colors with opacity */}
            <Box>
              <Text fontSize="sm" fontWeight="bold" mb={2}>
                Border Colors with Opacity
              </Text>
              <HStack gap={2} wrap="wrap">
                {[100, 60, 30].map((opacity) => (
                  <Box
                    key={opacity}
                    p={4}
                    borderWidth="2px"
                    borderColor={`border/${opacity}`}
                    minW="130px"
                  >
                    <Text fontSize="sm">border/{opacity}</Text>
                  </Box>
                ))}
              </HStack>
              <Text fontSize="xs" color="foreground/60" mt={2}>
                Demonstration of border opacity - use border-strong-* hierarchy
                in practice
              </Text>
            </Box>
          </VStack>
        </Box>

        {/* references */}
        <Box p={3} borderTopWidth="1px" borderColor="border-subtle-02">
          <Text fontSize="xs" color="foreground/70" fontStyle="italic">
            <strong>References:</strong> ADR-009 (Material Design 3 Opacity
            Overlays), ADR-016 (Improve Interaction State Contrast)
          </Text>
        </Box>
      </VStack>
    </Box>
  );
}
