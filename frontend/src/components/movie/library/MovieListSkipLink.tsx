import { Link } from "@chakra-ui/react";

export function MovieListSkipLink({
  targetId,
  children,
}: {
  targetId: string;
  children: string;
}) {
  return (
    <Link
      href={`#${targetId}`}
      position="absolute"
      zIndex="docked"
      clipPath="inset(50%)"
      bg="background"
      color="tertiary"
      px={2}
      py={1}
      textDecoration="underline"
      textUnderlineOffset="2px"
      _focus={{
        clipPath: "none",
        outline: "2px solid",
        outlineColor: "ring",
        outlineOffset: "2px",
      }}
      onClick={(event) => {
        const target = document.getElementById(targetId);
        if (!target) return;
        event.preventDefault();
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "start" });
      }}
    >
      {children}
    </Link>
  );
}
