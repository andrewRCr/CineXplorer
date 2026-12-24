import { useEffect, type ReactNode } from "react";

export function PageTitle({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} | CineXplorer`;
  }, [title]);

  return <>{children}</>;
}
