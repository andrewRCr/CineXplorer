import BaseLayout from "./BaseLayout";
import { pageContainerProps } from "./pageContainer";
import { Container } from "@chakra-ui/react";
import { Outlet, useMatch } from "react-router";
import { ROUTES } from "@/constants/routes";

const AppLayout = () => {
  const home = useMatch(ROUTES.HOME);
  const movieDetail = useMatch(ROUTES.MOVIE_DETAIL);
  return (
    <BaseLayout>
      {home || movieDetail ? (
        <Outlet />
      ) : (
        <Container {...pageContainerProps} flex="1">
          <Outlet />
        </Container>
      )}
    </BaseLayout>
  );
};
export default AppLayout;
