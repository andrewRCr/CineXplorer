import { SignUpNotice } from "@/components/auth/SignUpNotice";
import { Box, Button, VStack, Text } from "@chakra-ui/react";
import { TextLink, FloatingAlert } from "@/components/common";
import { AuthFormCard, FormField } from "@/components/auth";
import { priorityToaster } from "@/components/core/chakra/toaster";
import { useFormik } from "formik";
import { useFirstErrorFocus } from "@/hooks/auth/useFirstErrorFocus";
import {
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type SubmitEvent,
} from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { isPasswordTooShort, PASSWORD_TOO_SHORT } from "@/constants/password";
import { ROUTES } from "@/constants/routes";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { pressArea } from "@/theme/touch-target";
import { isLegalDocumentPath, loginPathFor } from "@/utilities/returnPath";

const Register = () => {
  const authContext = useAuthContext();
  const register = authContext?.register;
  const isInDemo = Boolean(authContext?.user?.demo_ends_at);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const loginPath = loginPathFor(searchParams.get("next"));
  const [registrationError, setRegistrationError] = useState("");
  const currentVisit = useRef<typeof location | null>(null);
  const isRefusedShort = useRef(false);
  const { form, leadToError } = useFirstErrorFocus();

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
      } else if (isRefusedShort.current) {
        // every field is checked again as focus leaves one, and the error stays until the password changes
        errors.password = PASSWORD_TOO_SHORT;
      }
      return errors;
    },
    onSubmit: async (values, { setFieldError }) => {
      const { username, email, password } = values;
      setRegistrationError("");
      // checked here, not in validate, so nobody is corrected while still typing
      if (isPasswordTooShort(password)) {
        isRefusedShort.current = true;
        setFieldError("password", PASSWORD_TOO_SHORT);
        return undefined;
      }
      if (register) {
        const submittedAddress = window.location.href;
        // the submit button shows registration's progress (formik.isSubmitting)
        const response = await register(username, email, password);

        if (response.success) {
          const message =
            "Account created! Check your email to verify your account before signing in. We delete accounts that aren't verified within 14 days.";
          // the browser address can change before the router commits the new visit
          const hasLeft =
            currentVisit.current !== location ||
            window.location.href !== submittedAddress ||
            isLegalDocumentPath(window.location.pathname);
          if (hasLeft || isInDemo) {
            // twice the usual time, for twice the usual words
            priorityToaster.success({ title: message, duration: 8000 });
            // the demo goes on. the sign-in page would send its visitor away with the next step unread.
            if (!hasLeft) void navigate(ROUTES.HOME);
            return true;
          }

          setRegistrationError("");
          // the sign-in page shows the next step in its card
          void navigate(loginPath, {
            state: {
              registrationSuccess: true,
              message,
            },
          });
        } else if (isLegalDocumentPath(window.location.pathname)) {
          priorityToaster.error({ title: response.error.message });
        } else {
          setRegistrationError(response.error.message);
        }
        return true;
      }
      return undefined;
    },
  });

  const send = async (event: SubmitEvent) => {
    event.preventDefault();
    // formik gives nothing back when a mistake kept the form from being sent
    if ((await formik.submitForm()) === undefined) leadToError();
  };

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
        {registrationError && (
          <Box w="full" mb={6}>
            <FloatingAlert
              status="error"
              onDismiss={() => setRegistrationError("")}
            >
              {registrationError}
            </FloatingAlert>
          </Box>
        )}
        <form ref={form} onSubmit={(event) => void send(event)}>
          <VStack gap="24px" align="flex-start">
            <Text as="h1" fontSize="xl" fontWeight="semibold">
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
                isRefusedShort.current = false;
                formik.handleChange(e);
                setRegistrationError("");
              }}
              onBlur={formik.handleBlur}
              autoComplete="new-password"
            />

            <Button
              type="submit"
              css={pressArea()}
              width="full"
              fontSize="md"
              loading={formik.isSubmitting}
              loadingText="Creating account..."
            >
              Create account
            </Button>
            <SignUpNotice />
            <Text mt="16px" textAlign="center" w="100%" fontSize="md">
              Already have an account?{" "}
              <TextLink
                to={loginPath}
                onClick={(event: MouseEvent) => {
                  if (!isInDemo) return;
                  // signing in ends the demo, and signing out of it opens the sign-in page
                  event.preventDefault();
                  void authContext?.logout();
                }}
              >
                Sign in
              </TextLink>
            </Text>
          </VStack>
        </form>
      </AuthFormCard>
    </Box>
  );
};

export default Register;
