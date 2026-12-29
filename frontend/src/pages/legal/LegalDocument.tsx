import { Box, Heading, Link, Stack, Text } from "@chakra-ui/react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { NavigationType, useLocation, useNavigationType } from "react-router";

interface LegalDocumentProps {
  title: string;
  effectiveDate: string;
  children: ReactNode;
}

export function LegalDocument({
  title,
  effectiveDate,
  children,
}: LegalDocumentProps) {
  const { hash, key } = useLocation();
  const navigationType = useNavigationType();
  const content = useRef<HTMLDivElement>(null);
  const titleHeading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    let id = "";
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch (error) {
      if (!(error instanceof URIError)) throw error;
    }
    const heading = id
      ? content.current?.querySelector<HTMLHeadingElement>(
          `:is(h2, h3)#${CSS.escape(id)}`,
        )
      : null;
    if (heading) {
      heading.scrollIntoView();
      heading.focus({ preventScroll: true });

      const fonts = document.fonts;
      const fontsLoading = fonts?.status === "loading";
      const pageLoading = document.readyState !== "complete";
      if (!fontsLoading && !pageLoading) return undefined;

      // until fonts and the page finish loading, the reader's own scrolling takes precedence over the fragment
      const watch = new AbortController();
      let active = true;
      let readerScrolled = false;
      for (const event of ["pointerdown", "wheel", "keydown"]) {
        window.addEventListener(
          event,
          () => {
            readerScrolled = true;
          },
          { capture: true, passive: true, signal: watch.signal },
        );
      }
      let loading = Number(fontsLoading) + Number(pageLoading);
      const settle = () => {
        loading -= 1;
        if (loading === 0) watch.abort();
      };
      if (fontsLoading) {
        // font loading can move the heading after the initial scroll
        void fonts.ready.then(() => {
          if (watch.signal.aborted) return;
          if (!readerScrolled && document.activeElement === heading) {
            heading.scrollIntoView();
          }
          settle();
        });
      }
      if (pageLoading) {
        // Firefox scrolls to the address's fragment once more just after the load event, even once the
        // reader has scrolled away, so put them back where they were
        window.addEventListener(
          "load",
          () => {
            if (readerScrolled) {
              const { scrollX, scrollY } = window;
              window.setTimeout(() => {
                if (active && window.scrollY !== scrollY) {
                  window.scrollTo(scrollX, scrollY);
                }
              }, 0);
            }
            settle();
          },
          { once: true, signal: watch.signal },
        );
      }
      return () => {
        active = false;
        watch.abort();
      };
    }

    window.scrollTo(0, 0);
    if (!hash && navigationType !== NavigationType.Pop) {
      titleHeading.current?.focus({ preventScroll: true });
    }
    return undefined;
  }, [hash, key, navigationType]);

  return (
    <Stack ref={content} gap={4} py={8} mx="auto" w="full" maxW="3xl" minW="0">
      <Heading as="h1" size="2xl" ref={titleHeading} tabIndex={-1}>
        {title}
      </Heading>
      <Text color="on-muted">
        <strong>Effective:</strong> {effectiveDate}
      </Text>
      {children}
    </Stack>
  );
}

export function LegalHeading({
  as,
  children,
}: {
  as: "h2" | "h3";
  children: string;
}) {
  const id = children
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, "-");

  return (
    <Heading
      as={as}
      id={id}
      tabIndex={-1}
      size={as === "h2" ? "xl" : "lg"}
      mt={as === "h2" ? 4 : 2}
    >
      {children}
    </Heading>
  );
}

export function ContactLink() {
  return (
    <Link
      // part of the line it stands in, so an address too long for a narrow window's line breaks where that line ends
      display="inline"
      overflowWrap="anywhere"
      variant="underline"
      href="mailto:cinexplorer@andrewcreekmore.dev"
    >
      cinexplorer@andrewcreekmore.dev
    </Link>
  );
}

export function LegalTableRegion({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Box
      role="region"
      aria-label={label}
      tabIndex={0}
      overflowX="auto"
      focusVisibleRing="outside"
      focusRingColor="ring"
    >
      {children}
    </Box>
  );
}
