/**
 * AuthContext
 *
 * this React context object holds the authentication state and actions for the application.
 * it is provided by AuthContextProvider and consumed via useAuthContext.
 *
 * relationship:
 * - value is set by AuthContextProvider using useAuth.
 * - accessed by components using useAuthContext.
 */
import { createContext } from "react";
import type { AuthStateProps } from "@/types/auth-state";

export const AuthContext = createContext<AuthStateProps | null>(null);
