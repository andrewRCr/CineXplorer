/**
 * AuthContextProvider
 *
 * this component wraps the application and provides auth state and actions to all child components via React context.
 * it uses the AuthContext to share the state returned by useAuth.
 *
 * relationship:
 * - uses useAuth to manage authentication state and actions.
 * - provides AuthContext to descendants.
 * - components can access auth state using useAuthContext.
 */
import { AuthContext } from "@/contexts/AuthContext";
import { useAuth } from "@/hooks/auth/useAuth";

export function AuthContextProvider(props: React.PropsWithChildren<unknown>) {
  const authState = useAuth();
  return (
    <AuthContext.Provider value={authState}>
      {props.children}
    </AuthContext.Provider>
  );
}

export default AuthContextProvider;
