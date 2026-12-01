import {
  forwardRef,
  type ReactNode,
  type ElementType,
  useState,
  useEffect,
  useRef,
} from "react";
import { flushSync } from "react-dom";
import { Box, type BoxProps } from "@chakra-ui/react";

type PageHeaderOwnProps<T extends ElementType = ElementType> = {
  as?: T;
  title: string | { main: string; secondary?: string };
  showAccent?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  children?: ReactNode;
};

type PageHeaderProps<T extends ElementType> = PageHeaderOwnProps<T> &
  Omit<BoxProps, keyof PageHeaderOwnProps>;

const sizeStyles = {
  sm: { fontSize: "xl", minHeight: "40px" },
  md: { fontSize: "2xl", minHeight: "50px" },
  lg: { fontSize: "3xl", minHeight: "60px" },
  xl: { fontSize: "4xl", minHeight: "70px" },
};

const PageHeader = forwardRef(
  <T extends ElementType = "div">(
    {
      as,
      title,
      showAccent = true,
      size = "lg",
      children,
      ...props
    }: PageHeaderProps<T>,
    ref: React.Ref<HTMLElement>,
  ) => {
    const Component = as || "div";
    const styles = sizeStyles[size];
    const [animationPhase, setAnimationPhase] = useState<
      "reset" | "ready" | "animating"
    >("reset");

    // refs to track timer IDs for cleanup
    const titleTimersRef = useRef<{
      ready?: ReturnType<typeof setTimeout>;
      animating?: ReturnType<typeof setTimeout>;
    }>({});
    const mountTimersRef = useRef<{
      initial?: ReturnType<typeof setTimeout>;
      animating?: ReturnType<typeof setTimeout>;
    }>({});

    // trigger animation on title change
    useEffect(() => {
      // capture ref for cleanup (ESLint react-hooks/exhaustive-deps)
      const timers = titleTimersRef.current;
      // unmount guard - prevents state updates after component unmounts
      let cancelled = false;

      // use microtasks to avoid React warning while keeping flushSync functionality
      queueMicrotask(() => {
        if (cancelled) return;

        // step 1: force reset with no transition
        flushSync(() => {
          setAnimationPhase("reset");
        });

        // step 2: enable transition but stay at 0%
        timers.ready = setTimeout(() => {
          if (cancelled) return;
          flushSync(() => {
            setAnimationPhase("ready");
          });

          // step 3: animate to 100%
          timers.animating = setTimeout(() => {
            if (cancelled) return;
            setAnimationPhase("animating");
          }, 50);
        }, 50);
      });

      return () => {
        cancelled = true;
        if (timers.ready) clearTimeout(timers.ready);
        if (timers.animating) clearTimeout(timers.animating);
      };
    }, [title]);

    // trigger initial animation on mount
    useEffect(() => {
      // capture ref for cleanup (ESLint react-hooks/exhaustive-deps)
      const timers = mountTimersRef.current;
      // unmount guard - prevents state updates after component unmounts
      let cancelled = false;

      timers.initial = setTimeout(() => {
        if (cancelled) return;
        setAnimationPhase("ready");
        timers.animating = setTimeout(() => {
          if (cancelled) return;
          setAnimationPhase("animating");
        }, 50);
      }, 50);

      return () => {
        cancelled = true;
        if (timers.initial) clearTimeout(timers.initial);
        if (timers.animating) clearTimeout(timers.animating);
      };
    }, []);

    // handle title structure - string or object with main/secondary parts
    const titleData =
      typeof title === "string" ? { main: title, secondary: undefined } : title;

    return (
      <Box
        data-testid="page-header"
        ref={ref}
        as={Component}
        flexShrink={0}
        mb={2}
        minHeight={styles.minHeight}
        display="flex"
        alignItems="flex-end"
        width="100%"
        {...props}
      >
        <Box
          data-testid="page-header-title"
          fontSize={styles.fontSize}
          fontWeight="normal"
          fontStyle="italic"
          fontFamily="heading"
          color="foreground"
          textAlign="left"
          mb={1}
          position="relative"
          display="block"
        >
          {/* render main part of title */}
          <Box as="span" position="relative" display="inline-block">
            {titleData.main}
            {/* accent underline only under main title */}
            {showAccent && (
              <Box
                data-testid="page-header-accent"
                position="absolute"
                bottom="-2px"
                left="0"
                width={animationPhase === "animating" ? "100%" : "0%"}
                height="2px"
                backgroundColor="tertiary"
                borderRadius="1px"
                transition={
                  animationPhase === "reset" ? "none" : "width 0.3s ease-out"
                }
              />
            )}
          </Box>
          {/* render secondary part without underline */}
          {titleData.secondary && (
            <Box as="span" ml={1}>
              {titleData.secondary}
            </Box>
          )}
          {children}
        </Box>
      </Box>
    );
  },
);

PageHeader.displayName = "PageHeader";

export default PageHeader;
