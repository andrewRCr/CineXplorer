import { pageContainerProps } from "./pageContainer";
import { Container } from "@chakra-ui/react";
import { Outlet, useMatch } from "react-router";
import { ROUTES } from "@/constants/routes";

const AppLayout = () => {
  const home = useMatch(ROUTES.HOME);
  const movieDetail = useMatch(ROUTES.MOVIE_DETAIL);
  return home || movieDetail ? (
    <Outlet />
  ) : (
    <Container {...pageContainerProps} flex="1">
      <Outlet />
    </Container>
  );
};
export default AppLayout;
