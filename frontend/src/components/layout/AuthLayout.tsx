import { Box } from "@chakra-ui/react";
import { Outlet } from "react-router";

const AuthLayout = () => (
  <Box position="relative" flex="1" w="100%">
    <Outlet />
  </Box>
);

export default AuthLayout;
