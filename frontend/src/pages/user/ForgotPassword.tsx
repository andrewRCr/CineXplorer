import { Box, Button, VStack, Text } from "@chakra-ui/react";
import { TextLink, FloatingAlert } from "@/components/common";
import { AuthFormCard, FormField } from "@/components/auth";
import { useFormik } from "formik";
import { useFirstErrorFocus } from "@/hooks/auth/useFirstErrorFocus";
import { useState, type SubmitEvent } from "react";
import { useSearchParams } from "react-router";
import * as authService from "@/services/authService";
import { pressArea } from "@/theme/touch-target";
import { getErrorStatus } from "@/utilities/axiosErrorUtils";
import { loginPathFor } from "@/utilities/returnPath";

const ForgotPassword = () => {
  const [searchParams] = useSearchParams();
  const loginPath = loginPathFor(searchParams.get("next"));
  const [success, setSuccess] = useState(false);
  const [sendError, setSendError] = useState("");
  const { form, leadToError } = useFirstErrorFocus();

  const formik = useFormik({
    initialValues: {
      email: "",
    },
    validate: (values) => {
      const errors: Partial<typeof values> = {};
      if (!values.email) {
        errors.email = "Required";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
        errors.email = "Invalid email address";
      }
      return errors;
    },
    onSubmit: async (values) => {
      setSendError("");
      try {
        await authService.requestPasswordReset(
          values.email,
          () => form.current !== null,
        );
        setSuccess(true);
      } catch (error) {
        // no answer, a server's failure and too many tries say nothing about whether an account exists. any other
        // refusal might, so it gets the same confirmation as a sent email.
        const status = getErrorStatus(error);
        if (status === undefined)
          setSendError(
            "We couldn't send the email. Check your connection and try again.",
          );
        else if (status >= 500)
          setSendError(
            "We couldn't send the email. Please try again in a few minutes.",
          );
        else if (status === 429)
          setSendError("Too many tries. Wait a minute, then try again.");
        else setSuccess(true);
      }
      return true;
    },
  });

  const send = async (event: SubmitEvent) => {
    event.preventDefault();
    // formik gives nothing back when a mistake kept the form from being sent
    if ((await formik.submitForm()) === undefined) leadToError();
  };

  if (success) {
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
          <VStack gap="24px" align="flex-start">
            <Text as="h1" fontSize="xl" fontWeight="semibold">
              Check your email
            </Text>
            <Text fontSize="md" color="on-muted">
              If an account exists with that email address, we've sent password
              reset instructions. Check your inbox and spam folder.
            </Text>
            <TextLink to={loginPath} minH="24px" css={pressArea()}>
              Back to sign in
            </TextLink>
          </VStack>
        </AuthFormCard>
      </Box>
    );
  }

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
        {sendError && (
          <Box w="full" mb={6}>
            <FloatingAlert status="error" onDismiss={() => setSendError("")}>
              {sendError}
            </FloatingAlert>
          </Box>
        )}
        <form ref={form} onSubmit={(event) => void send(event)}>
          <VStack gap="24px" align="flex-start">
            <Text as="h1" fontSize="xl" fontWeight="semibold">
              Reset your password
            </Text>
            <Text fontSize="md" color="on-muted">
              Enter your email address and we'll send you a link to reset your
              password.
            </Text>
            <FormField
              name="email"
              label="Email address"
              type="email"
              value={formik.values.email}
              error={formik.errors.email}
              touched={formik.touched.email}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              autoComplete="email"
              autoFocus
            />

            <Button
              type="submit"
              css={pressArea()}
              variant="solid"
              bg="primary"
              color="on-primary"
              _hover={{ bg: "primary-hover" }}
              _active={{ bg: "primary-active" }}
              width="full"
              fontSize="md"
              loading={formik.isSubmitting}
              loadingText="Sending..."
            >
              Send reset link
            </Button>

            <Text textAlign="center" w="100%" fontSize="md">
              Remember your password?{" "}
              <TextLink to={loginPath}>Sign in</TextLink>
            </Text>
          </VStack>
        </form>
      </AuthFormCard>
    </Box>
  );
};

export default ForgotPassword;
