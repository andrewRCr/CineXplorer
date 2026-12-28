/**
 * ProtectedRoute
 *
 * a layout route for pages that need a signed-in user. it waits while the sign-in check is in
 * flight, sends a signed-out visitor to sign in with the requested page as `next`, and otherwise
 * renders the matched page.
 */
import { Navigate, Outlet, useLocation } from "react-router";
import LoadingContent from "@/components/layout/LoadingContent";
import { PageTitle } from "@/components/layout/PageTitle";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { loginPathFor } from "@/utilities/returnPath";

const ProtectedRoute = () => {
  const status = useAuthContext()?.status ?? "anonymous";
  const location = useLocation();

  if (status === "resolving") {
    const title = "Checking your sign-in";
    return (
      <PageTitle title={title}>
        <LoadingContent message={`${title}...`} />
      </PageTitle>
    );
  }

  if (status === "anonymous") {
    return (
      <>
        <LoadingContent message="Checking your sign-in..." />
        <Navigate
          to={loginPathFor(`${location.pathname}${location.search}`)}
          replace={true}
        />
      </>
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
