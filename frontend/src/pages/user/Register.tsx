import { SignUpNotice } from "@/components/auth/SignUpNotice";
import { Box, Button, VStack, Text } from "@chakra-ui/react";
import {
  TextLink,
  FloatingAlert,
  FloatingAlertContainer,
} from "@/components/common";
import { AuthFormCard, FormField } from "@/components/auth";
import { priorityToaster } from "@/components/core/chakra/toaster";
import { useFormik } from "formik";
import { useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { isLegalDocumentPath, loginPathFor } from "@/utilities/returnPath";

const Register = () => {
  const authContext = useAuthContext();
  const register = authContext?.register;
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const loginPath = loginPathFor(searchParams.get("next"));
  const [registrationError, setRegistrationError] = useState("");
  const currentVisit = useRef<typeof location | null>(null);

  useLayoutEffect(() => {
    currentVisit.current = location;
    return () => {
      currentVisit.current = null;
    };
  }, [location]);

  const formik = useFormik({
    initialValues: {
      username: "",
      email: "",
      password: "",
    },
    validate: (values) => {
      const errors: Partial<typeof values> = {};
      if (!values.username) {
        errors.username = "Required";
      }
      if (!values.email) {
        errors.email = "Required";
      }
      if (!values.password) {
        errors.password = "Required";
      }
      return errors;
    },
    onSubmit: async (values) => {
      const { username, email, password } = values;
      if (register) {
        const submittedAddress = window.location.href;
        // the submit button shows registration's progress (formik.isSubmitting)
        const response = await register(username, email, password);

        if (response.success) {
          const message =
            "Account created! Check your email to verify your account before signing in.";
          // the browser address can change before the router commits the new visit
          if (
            currentVisit.current !== location ||
            window.location.href !== submittedAddress ||
            isLegalDocumentPath(window.location.pathname)
          ) {
            priorityToaster.success({ title: message });
            return;
          }

          setRegistrationError("");
          // the sign-in page shows the next step in its card
          void navigate(loginPath, {
            state: {
              registrationSuccess: true,
              message,
            },
          });
        } else {
          setRegistrationError(response.error.message);
        }
      }
    },
  });

  return (
    <Box
      position="relative"
      minH="100%"
      display="flex"
      alignItems="center"
      justifyContent="center"
      paddingY="32px"
    >
      <AuthFormCard>
        <form onSubmit={formik.handleSubmit}>
          <VStack gap="24px" align="flex-start">
            <Text as="h1" fontSize="20px" fontWeight="semibold">
              Create an account
            </Text>
            <FormField
              name="email"
              label="Email address"
              type="email"
              value={formik.values.email}
              error={formik.errors.email}
              touched={formik.touched.email}
              onChange={(e) => {
                formik.handleChange(e);
                setRegistrationError("");
              }}
              onBlur={formik.handleBlur}
              autoComplete="email"
              autoFocus
            />
            <FormField
              name="username"
              label="CineXplorer username"
              value={formik.values.username}
              error={formik.errors.username}
              touched={formik.touched.username}
              onChange={(e) => {
                formik.handleChange(e);
                setRegistrationError("");
              }}
              onBlur={formik.handleBlur}
              autoComplete="username"
            />
            <FormField
              name="password"
              label="Password"
              type="password"
              value={formik.values.password}
              error={formik.errors.password}
              touched={formik.touched.password}
              onChange={(e) => {
                formik.handleChange(e);
                setRegistrationError("");
              }}
              onBlur={formik.handleBlur}
              autoComplete="new-password"
            />

            <Button
              type="submit"
              width="full"
              fontSize="16px"
              loading={formik.isSubmitting}
              loadingText="Creating account..."
            >
              Create account
            </Button>
            <SignUpNotice />
            <Text mt="16px" textAlign="center" w="100%" fontSize="16px">
              Already have an account?{" "}
              <TextLink to={loginPath}>Sign in</TextLink>
            </Text>
          </VStack>
        </form>
      </AuthFormCard>

      {/* floating alert - positioned above form, no layout shift */}
      {/* registration errors use persistent alert; success redirects to login with alert there */}
      {registrationError && (
        <FloatingAlertContainer>
          <FloatingAlert
            status="error"
            onDismiss={() => setRegistrationError("")}
          >
            {registrationError}
          </FloatingAlert>
        </FloatingAlertContainer>
      )}
    </Box>
  );
};

export default Register;
