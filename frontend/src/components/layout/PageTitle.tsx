import { useEffect, type ReactNode } from "react";
import { useLocation } from "react-router";
import { getRouteTitle, setPageTitle } from "@/utilities/pageTitle";

export function PageTitle({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    setPageTitle(title);
  }, [title]);

  return <>{children}</>;
}

export function RoutePageTitle({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <PageTitle title={getRouteTitle(pathname)}>{children}</PageTitle>;
}
