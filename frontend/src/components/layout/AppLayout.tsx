import { pageContainerProps } from "./pageContainer";
import { Container } from "@chakra-ui/react";
import { Outlet, useMatch } from "react-router";
import { ROUTES } from "@/constants/routes";

const AppLayout = () => {
  const home = useMatch(ROUTES.HOME);
  const movieDetail = useMatch(ROUTES.MOVIE_DETAIL);
  const personDetail = useMatch(ROUTES.PERSON_DETAIL);
  return home || movieDetail || personDetail ? (
    <Outlet />
  ) : (
    <Container {...pageContainerProps} flex="1">
      <Outlet />
    </Container>
  );
};
export default AppLayout;
