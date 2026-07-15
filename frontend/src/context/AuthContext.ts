/**
 * AuthContext — extracted from AppNavigator to break the circular dependency:
 * AppNavigator → SplashScreen → AppNavigator (require cycle).
 *
 * Import useAuth from here in any screen that needs auth state.
 */
import { createContext, useContext } from 'react';

export interface AuthContextType {
  token: string | null;
  setToken: (token: string | null) => void;
  userEmail: string;
  setUserEmail: (email: string) => void;
  givenName: string;
  setGivenName: (name: string) => void;
  gender: 'male' | 'female';
  setGender: (gender: 'male' | 'female') => void;
  appAnalysisPermission: boolean;
  setAppAnalysisPermission: (allowed: boolean) => void;
  activeGoals: string[];
  setActiveGoals: (goals: string[]) => void;
  syncProfileFromCloud: (customToken?: string | null) => Promise<void>;
}

export const AuthContext = createContext<AuthContextType>({
  token: null,
  setToken: () => {},
  userEmail: '',
  setUserEmail: () => {},
  givenName: 'User',
  setGivenName: () => {},
  gender: 'female',
  setGender: () => {},
  appAnalysisPermission: false,
  setAppAnalysisPermission: () => {},
  activeGoals: [],
  setActiveGoals: () => {},
  syncProfileFromCloud: async () => {},
});

export const useAuth = () => useContext(AuthContext);
