import { SignUpNotice } from "@/components/auth/SignUpNotice";
import { DemoTextButton } from "@/components/auth/DemoTextButton";
import { isRecord } from "@/utilities/typeGuards";
import { ROUTES } from "@/constants/routes";
import { Box, VStack, Text, HStack, Checkbox, Button } from "@chakra-ui/react";
import { TextLink, FloatingAlert } from "@/components/common";
import {
  AuthFormCard,
  FormField,
  EmailVerificationDialog,
  PasswordResetDialog,
} from "@/components/auth";
import type { VerificationState } from "@/components/auth";
import { useFormik } from "formik";
import {
  matchPath,
  useNavigate,
  useLocation,
  useSearchParams,
} from "react-router";
import useAuthContext from "@/hooks/auth/useAuthContext";
import { useDemoStart } from "@/hooks/auth/useDemoStart";
import { useOAuthFlow } from "@/hooks/auth/useOAuthFlow";
import { SIGNED_OUT, useLoginAlerts } from "@/hooks/auth/useLoginAlerts";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { FaGoogle, FaGithub } from "react-icons/fa";
import { ERROR_CODES } from "@/constants/errors";
import * as authService from "@/services/authService";
import GoogleLogo from "@/assets/GoogleLogo";
import GitHubLogo from "@/assets/GitHubLogo";
import LoadingContent from "@/components/layout/LoadingContent";
import { priorityToaster } from "@/components/core/chakra/toaster";
import { isAxiosError } from "@/utilities/axiosErrorUtils";
import {
  authPathFor,
  isLegalDocumentPath,
  loginPathFor,
  returnPathFrom,
  safeReturnPath,
} from "@/utilities/returnPath";
import logger from "@/services/logger";
import { pressArea } from "@/theme/touch-target";

// ============================================================================
// login page
// ============================================================================
//
// this page handles multiple authentication flows:
//
// 1. FORM LOGIN - username/email + password authentication
// 2. OAUTH LOGIN - Google/GitHub social authentication
// 3. EMAIL VERIFICATION - ?verify=TOKEN param triggers verification dialog
// 4. PASSWORD RESET - ?reset=KEY param triggers reset dialog
// 5. REDIRECT HANDLING - messages from registration, OAuth callback, etc.
//
// ============================================================================

function readEmailLink(params: URLSearchParams) {
  const verify = params.get("verify");
  if (verify) return { action: "verify", token: verify } as const;
  const reset = params.get("reset");
  return reset ? ({ action: "reset", token: reset } as const) : null;
}

function readLiveEmailLink() {
  return readEmailLink(new URLSearchParams(window.location.search));
}

function isLiveLogin(location: Pick<Location, "pathname" | "search" | "hash">) {
  const current = window.location;
  return (
    matchPath(ROUTES.LOGIN, current.pathname) !== null &&
    current.pathname === location.pathname &&
    current.search === location.search &&
    current.hash === location.hash
  );
}

const Login = () => {
  // ==========================================================================
  // core hooks & context
  // ==========================================================================

  const authContext = useAuthContext();
  const isAuthenticated = authContext?.isAuthenticated;
  const isInDemo = Boolean(authContext?.user?.demo_ends_at);
  const login = authContext?.login;
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // alert state (general errors, email verification, notices), shown in the card above the form
  const {
    alert,
    showGeneralError,
    showEmailVerificationError,
    showNotice,
    showSignOutFailed,
    settleSignOut,
    clearAlert,
    clearErrorAlert,
    handleResendVerification,
  } = useLoginAlerts();

  // OAuth flow (Google/GitHub)
  // note: clearLoading is not destructured - automatic sync in useOAuthFlow handles it
  const {
    isLoading: isOAuthLoading,
    provider: oauthProvider,
    canNavigate: oauthCanNavigate,
    initializeOAuth,
  } = useOAuthFlow((error) => showGeneralError(error));

  // ==========================================================================
  // form login state
  // ==========================================================================

  const [isLoggingIn, setIsLoggingIn] = useState(false);
  // signing in waits for a repeated sign-out, whose answer would delete the new sign-in's refresh cookie
  const [isSigningOut, setIsSigningOut] = useState(false);
  const { startDemo, isStarting } = useDemoStart(showGeneralError);

  const formik = useFormik({
    initialValues: {
      username: "",
      password: "",
      rememberMe: false,
    },
    validate: (values) => {
      const errors: Partial<typeof values> = {};
      if (!values.username) {
        errors.username = "Required";
      }
      if (!values.password) {
        errors.password = "Required";
      }
      // field validation errors replace an alert error; a notice stays until the visitor types or dismisses it
      if (Object.keys(errors).length > 0) {
        clearErrorAlert();
      }
      return errors;
    },
    onSubmit: async (values) => {
      const { username, password } = values;
      if (!login) return;

      // the submit button shows the sign-in's progress (formik.isSubmitting)
      setIsLoggingIn(true);
      clearErrorAlert();
      const response = await login(
        username,
        password,
        formik.values.rememberMe,
      );
      setIsLoggingIn(false);

      if (response.success) {
        clearAlert();
        if (
          visitMounted.current &&
          !isLegalDocumentPath(window.location.pathname) &&
          !latest.current.emailDialogOpen &&
          !readLiveEmailLink()
        ) {
          void navigate(returnPathFrom(location.search));
        }
      } else {
        handleLoginError(response.error);
      }
    },
  });

  const handleLoginError = (error: {
    status: number;
    message: string;
    code?: string;
    email?: string;
    resend_token?: string;
  }) => {
    const { status, message, code, email: maskedEmail, resend_token } = error;

    // check for email verification error (special case with resend action)
    // backend returns 403 for unverified email with resend_token
    const isEmailVerificationError =
      status === 403 &&
      (code === ERROR_CODES.EMAIL_NOT_VERIFIED ||
        message.toLowerCase().includes("verify your email") ||
        message.toLowerCase().includes("email verification") ||
        message.toLowerCase().includes("verify email"));

    if (isEmailVerificationError && resend_token) {
      // token-based resend works for all login methods (email or username)
      const alertMessage = maskedEmail
        ? `Verify your email address to sign in. Use the link we sent to ${maskedEmail} when you signed up, or get a new one below. We delete accounts that aren't verified within 14 days of signing up.`
        : "Please check your inbox for a verification link.";
      showEmailVerificationError(alertMessage, resend_token);
    } else if (isEmailVerificationError) {
      // fallback: no token (shouldn't happen with current backend)
      showGeneralError(message);
    } else {
      showGeneralError(message);
    }
  };

  // ==========================================================================
  // email links (?verify=TOKEN or ?reset=KEY)
  // ==========================================================================

  const urlLink = readEmailLink(searchParams);
  const hasUrlLink = urlLink !== null;
  const returnTo = safeReturnPath(searchParams.get("next"));
  const [emailLink, setEmailLink] = useState(
    () => urlLink && { ...urlLink, returnPath: returnTo },
  );
  const [emailDialogOpen, setEmailDialogOpen] = useState(emailLink !== null);
  const [verification, setVerification] = useState<{
    state: NonNullable<VerificationState>;
    message?: string;
  }>({ state: "pending" });

  // only a new link replaces the dialog. clearing the URL leaves its result visible.
  if (
    urlLink &&
    (emailLink?.action !== urlLink.action || emailLink.token !== urlLink.token)
  ) {
    setEmailLink({ ...urlLink, returnPath: returnTo });
    setEmailDialogOpen(true);
    setVerification({ state: "pending" });
  }

  const latest = useRef({
    location,
    emailLink,
    emailDialogOpen,
    isAuthenticated,
    isInDemo,
  });
  useLayoutEffect(() => {
    latest.current = {
      location,
      emailLink,
      emailDialogOpen,
      isAuthenticated,
      isInDemo,
    };
  }, [location, emailLink, emailDialogOpen, isAuthenticated, isInDemo]);

  const visitMounted = useRef(false);
  useLayoutEffect(() => {
    visitMounted.current = true;
    return () => {
      visitMounted.current = false;
    };
  }, []);

  const isCurrentEmailLink = () => {
    if (!emailLink || latest.current.emailLink !== emailLink) return false;
    if (!matchPath(ROUTES.LOGIN, window.location.pathname)) return true;
    const liveLink = readLiveEmailLink();
    return (
      !liveLink ||
      (liveLink.action === emailLink.action &&
        liveLink.token === emailLink.token)
    );
  };

  const ownsEmailLink = () => visitMounted.current && isCurrentEmailLink();

  const clearEmailLink = () => {
    if (!isLiveLogin(latest.current.location)) return false;
    const liveLink = readLiveEmailLink();
    if (
      !liveLink ||
      liveLink.action !== emailLink?.action ||
      liveLink.token !== emailLink.token
    )
      return false;
    void navigate(loginPathFor(emailLink.returnPath), {
      replace: true,
      state: {},
    });
    return true;
  };

  const dismissEmailLink = () => {
    if (!ownsEmailLink()) return;
    setEmailDialogOpen(false);
    clearEmailLink();
  };

  const verificationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // cleanup verification timeout on unmount
  useEffect(() => {
    return () => {
      if (verificationTimeoutRef.current) {
        clearTimeout(verificationTimeoutRef.current);
      }
    };
  }, []);

  const handleVerifyEmail = async () => {
    if (emailLink?.action !== "verify" || verification.state !== "pending")
      return;

    setVerification({ state: "verifying" });

    try {
      const response = await authService.verifyEmail(emailLink.token);
      const notice = latest.current.isInDemo
        ? "Email verified. Sign out of the demo to sign in."
        : "Email verified. You can now sign in.";
      if (isLegalDocumentPath(window.location.pathname)) {
        priorityToaster.success({ title: notice });
        return;
      }
      if (!ownsEmailLink()) return;
      setVerification({
        state: "success",
        message: response.message || "Email verified successfully!",
      });

      // pre-fill the username field with verified email (reduces friction)
      if (response.email) {
        void formik.setFieldValue("username", response.email);
      }

      clearEmailLink();
      if (latest.current.isAuthenticated) {
        priorityToaster.success({
          title: latest.current.isInDemo ? notice : "Email verified.",
        });
      } else {
        setEmailDialogOpen(true);
        showNotice(notice);
      }

      // clear verification UI after short delay to let user see success
      verificationTimeoutRef.current = setTimeout(() => {
        if (ownsEmailLink()) setEmailDialogOpen(false);
      }, 1500);
    } catch (error: unknown) {
      const legalPageOpen = isLegalDocumentPath(window.location.pathname);
      if (!legalPageOpen && !ownsEmailLink()) return;
      logger.error("Email verification error:", error);

      // extract error message
      let errorMessage =
        "Verification failed. The link may be expired or invalid.";
      if (isAxiosError(error)) {
        const data = error.response?.data;
        if (data?.error) errorMessage = data.error;
      }
      if (legalPageOpen) {
        priorityToaster.error({ title: errorMessage });
        return;
      }
      if (!latest.current.isAuthenticated) setEmailDialogOpen(true);
      setVerification({ state: "error", message: errorMessage });
      clearEmailLink();
    }
  };

  // ==========================================================================
  // password reset flow (?reset=KEY)
  // ==========================================================================

  const handlePasswordResetSuccess = (autoLoggedIn: boolean) => {
    const legalPageOpen = isLegalDocumentPath(window.location.pathname);
    if (!legalPageOpen && !isCurrentEmailLink()) return;
    const showedSignedInToast =
      !autoLoggedIn &&
      !legalPageOpen &&
      visitMounted.current &&
      latest.current.isAuthenticated;
    if (showedSignedInToast) {
      priorityToaster.success({ title: "Password reset." });
    }

    setTimeout(() => {
      const legalPageOpen = isLegalDocumentPath(window.location.pathname);
      if (!legalPageOpen && !isCurrentEmailLink()) return;
      const ownsLink = !legalPageOpen && visitMounted.current;
      const dismissed =
        ownsLink &&
        !latest.current.emailDialogOpen &&
        isLiveLogin(latest.current.location);
      if (ownsLink) setEmailDialogOpen(false);
      const clearedLink = ownsLink && clearEmailLink();

      const notice =
        "Password reset. You can now sign in with your new password.";
      if (autoLoggedIn) {
        priorityToaster.success({
          title: "Password reset successfully!",
          description: "You are now signed in.",
          duration: 4000,
        });
        if (clearedLink || dismissed) void navigate(ROUTES.HOME);
      } else if (!showedSignedInToast) {
        if (legalPageOpen) {
          priorityToaster.success({ title: notice });
        } else if (ownsLink && latest.current.isAuthenticated) {
          priorityToaster.success({ title: "Password reset." });
        } else if (ownsLink) {
          showNotice(notice);
        }
      }
    }, 1500);
  };

  // ==========================================================================
  // redirect handling (location.state from other pages)
  // ==========================================================================

  useEffect(() => {
    const state: unknown = location.state;
    if (!isRecord(state)) return;
    const message =
      typeof state.message === "string" && state.message
        ? state.message
        : undefined;

    // email verified redirect (from verification link)
    if (state.emailVerified === true) {
      showNotice(message || "Email verified. You can now sign in.");
      void navigate(location.pathname, { replace: true, state: {} });
    }

    // registration success redirect
    if (state.registrationSuccess === true) {
      showNotice(
        message ||
          "Account created! Please check your email to verify your account before signing in. We delete accounts that aren't verified within 14 days.",
      );
      void navigate(loginPathFor(returnTo), { replace: true, state: {} });
    }

    // OAuth error redirect (keeps `next`, so a retry still returns to the requested page)
    if (state.oauthError === true) {
      showGeneralError(
        message || "OAuth authentication failed. Please try again.",
      );
      void navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: {},
      });
    }
  }, [location, navigate, returnTo, showGeneralError, showNotice]);

  // session expired redirect (from 401 interceptor)
  useEffect(() => {
    if (searchParams.get("session_expired") === "true") {
      showNotice("Session expired. Please sign in again.", "info");
      // clear the param from URL to prevent re-showing on refresh
      window.history.replaceState({}, "", ROUTES.LOGIN);
    }
  }, [searchParams, showNotice]);

  useEffect(() => {
    const current = window.location;
    const signedOut = searchParams.get("signed_out");
    const status = authContext?.status;
    if (
      !signedOut ||
      !status ||
      status === "resolving" ||
      current.pathname !== location.pathname ||
      current.search !== location.search ||
      current.hash !== location.hash
    )
      return;
    if (signedOut === "true") {
      if (status !== "anonymous") return;
      showNotice(SIGNED_OUT);
    } else if (signedOut !== "false") {
      return;
    } else if (status === "anonymous") {
      showSignOutFailed();
    } else {
      // a signed-in visitor leaves this page at once, so the message goes with them
      priorityToaster.error({
        title: "We couldn't sign you out.",
        description: "You're still signed in.",
      });
    }
    window.history.replaceState(window.history.state, "", ROUTES.LOGIN);
  }, [
    authContext?.status,
    location,
    searchParams,
    showNotice,
    showSignOutFailed,
  ]);

  const signOutAgain = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    // the alert keeps its button, and so the visitor's focus, while the request runs
    showSignOutFailed("Signing you out...");
    const confirmed = await authContext?.logout({ repeated: true });
    setIsSigningOut(false);
    settleSignOut(confirmed === true);
  };

  const tryDemo = () => {
    // a second refusal reads like the first, so screen readers hear it only in a new alert
    clearErrorAlert();
    void startDemo();
  };

  // ==========================================================================
  // auth redirect (already authenticated users)
  // ==========================================================================

  useEffect(() => {
    if (
      isAuthenticated &&
      !isLoggingIn &&
      !isStarting &&
      oauthCanNavigate &&
      !isLegalDocumentPath(window.location.pathname) &&
      (!emailLink || isLiveLogin(location)) &&
      !hasUrlLink &&
      !readLiveEmailLink() &&
      !emailDialogOpen
    ) {
      logger.debug("User already authenticated, redirecting");
      void navigate(returnPathFrom(location.search), { replace: true });
    }
  }, [
    isAuthenticated,
    navigate,
    isLoggingIn,
    isStarting,
    oauthCanNavigate,
    location,
    hasUrlLink,
    emailDialogOpen,
    emailLink,
  ]);

  // ==========================================================================
  // OAuth handlers
  // ==========================================================================

  const handleGoogleLogin = () => initializeOAuth("google", returnTo);
  const handleGithubLogin = () => initializeOAuth("github", returnTo);

  // ==========================================================================
  // render: OAuth loading state
  // ==========================================================================

  if (isOAuthLoading && oauthProvider) {
    return (
      <LoadingContent
        message={`Signing in with ${oauthProvider === "google" ? "Google" : "GitHub"}...`}
        icon={
          oauthProvider === "google" ? (
            <GoogleLogo size={64} />
          ) : (
            <Box color="foreground">
              <GitHubLogo size={64} />
            </Box>
          )
        }
      />
    );
  }

  // ==========================================================================
  // render: main login page
  // ==========================================================================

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
        {/* the card's one alert. screen readers hear notices through the app's live region (useLoginAlerts) and errors
            through their own role="alert". */}
        {alert && (
          <Box w="full" mb={6}>
            {alert.type === "emailVerification" && (
              <FloatingAlert
                status={alert.failed ? "warning" : "info"}
                onDismiss={clearAlert}
                action={
                  alert.resendToken
                    ? {
                        label: "Resend verification",
                        onClick: () =>
                          void handleResendVerification(alert.resendToken),
                      }
                    : undefined
                }
              >
                {alert.message}
              </FloatingAlert>
            )}
            {alert.type === "general" && (
              <FloatingAlert status="error" onDismiss={clearAlert}>
                {alert.message}
              </FloatingAlert>
            )}
            {alert.type === "signOutFailed" && (
              <FloatingAlert
                status="error"
                onDismiss={clearAlert}
                action={{
                  label: "Try again",
                  pending: isSigningOut,
                  onClick: () => void signOutAgain(),
                }}
              >
                {alert.message}
              </FloatingAlert>
            )}
            {alert.type === "notice" && (
              <FloatingAlert status={alert.status} onDismiss={clearAlert}>
                {alert.message}
              </FloatingAlert>
            )}
          </Box>
        )}

        <form onSubmit={formik.handleSubmit}>
          <VStack gap="24px" align="flex-start">
            <Text as="h1" fontSize="xl" fontWeight="semibold">
              Sign in
            </Text>
            <FormField
              name="username"
              label="Username or email address"
              value={formik.values.username}
              error={formik.errors.username}
              touched={formik.touched.username}
              onChange={(e) => {
                formik.handleChange(e);
                clearAlert();
              }}
              onBlur={formik.handleBlur}
              autoComplete="username"
              autoFocus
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
                clearAlert();
              }}
              onBlur={formik.handleBlur}
              autoComplete="current-password"
              mt={3}
            >
              <TextLink
                to={authPathFor("FORGOT_PASSWORD", returnTo)}
                fontSize="sm"
                minH="24px"
                // the field just above keeps its own press
                css={pressArea({ top: "0px" })}
              >
                Forgot password?
              </TextLink>
            </FormField>
            <Checkbox.Root
              mt={3}
              id="rememberMe"
              css={pressArea()}
              name="rememberMe"
              checked={formik.values.rememberMe}
              onCheckedChange={(details) => {
                void formik.setFieldValue(
                  "rememberMe",
                  Boolean(details.checked),
                );
              }}
              onBlur={() => {
                void formik.setFieldTouched("rememberMe", true);
              }}
            >
              <Checkbox.HiddenInput />
              <Checkbox.Control
                borderWidth="2px"
                borderColor="border-strong-01"
                _hover={{ bg: "layer-hover-01" }}
                _checked={{
                  bg: "primary",
                  borderColor: "primary",
                }}
              >
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Label fontSize="md">Remember me</Checkbox.Label>
            </Checkbox.Root>
            <Button
              mt={3}
              type="submit"
              css={pressArea()}
              width="full"
              fontSize="md"
              loading={formik.isSubmitting}
              disabled={isSigningOut || isStarting}
              loadingText="Signing in..."
            >
              Sign in
            </Button>

            {/* divider */}
            <Box position="relative" w="100%" mt={4}>
              <Box
                position="absolute"
                top="50%"
                left="0"
                right="0"
                h="1px"
                bg="border-subtle-01"
              />
              <Text
                position="relative"
                textAlign="center"
                bg="layer-01"
                px={3}
                mx="auto"
                w="fit-content"
                fontSize="sm"
                color="on-muted"
              >
                or continue with
              </Text>
            </Box>

            {/* OAuth buttons */}
            {/* a narrower padding than usual keeps the two side by side on a small phone; larger text stacks them */}
            <HStack gap={3} w="100%" mt={4} wrap="wrap">
              <Button
                flex="1"
                minW="max-content"
                px={1.5}
                variant="outline"
                fontSize="md"
                css={pressArea()}
                disabled={isSigningOut || isStarting}
                onClick={() => void handleGoogleLogin()}
              >
                <FaGoogle size={18} style={{ marginRight: "8px" }} />
                Google
              </Button>
              <Button
                flex="1"
                minW="max-content"
                px={1.5}
                variant="outline"
                fontSize="md"
                css={pressArea()}
                disabled={isSigningOut || isStarting}
                onClick={() => void handleGithubLogin()}
              >
                <FaGithub size={18} style={{ marginRight: "8px" }} />
                GitHub
              </Button>
            </HStack>

            <SignUpNotice />

            <Text
              mt="4px"
              textAlign="center"
              w="100%"
              fontSize="md"
              color="foreground"
            >
              Don't have an account?{" "}
              <TextLink to={authPathFor("REGISTER", returnTo)}>
                Create account
              </TextLink>
            </Text>
            <Text
              mt="4px"
              textAlign="center"
              w="100%"
              fontSize="md"
              color="foreground"
            >
              Just looking?{" "}
              <DemoTextButton
                isStarting={isStarting}
                isWaiting={isSigningOut || isLoggingIn}
                onPress={tryDemo}
                startingWords="Making your demo…"
              >
                Try the demo
              </DemoTextButton>
            </Text>
          </VStack>
        </form>
      </AuthFormCard>

      {/* ====================================================================
          dialogs
          ==================================================================== */}

      {/* email verification dialog - shown when ?verify=TOKEN in URL */}
      <EmailVerificationDialog
        verificationState={
          emailDialogOpen && emailLink?.action === "verify"
            ? verification.state
            : null
        }
        verificationMessage={verification.message ?? ""}
        onVerify={() => void handleVerifyEmail()}
        onDismiss={dismissEmailLink}
      />

      {/* password reset dialog - shown when ?reset=KEY in URL */}
      <PasswordResetDialog
        key={emailLink?.action === "reset" ? emailLink.token : undefined}
        resetKey={
          emailDialogOpen && emailLink?.action === "reset"
            ? emailLink.token
            : null
        }
        isSignedIn={isAuthenticated ?? false}
        onSubmit={authService.resetPassword}
        onSuccess={handlePasswordResetSuccess}
        onDismiss={dismissEmailLink}
      />
    </Box>
  );
};

export default Login;
