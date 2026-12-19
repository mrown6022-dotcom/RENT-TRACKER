import { createContext } from 'react';
import type { Owner } from '../../types/auth';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface SetupInput {
  name: string;
  email: string;
  password: string;
  setupToken: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

export interface RecoverInput {
  email: string;
  recoveryKey: string;
  newPassword: string;
}

export type SignInOutcome = { outcome: 'authenticated' } | { outcome: 'pending' };

export interface AuthContextValue {
  status: AuthStatus;
  owner: Owner | null;
  setupRequired: boolean;
  signIn: (input: SignInInput) => Promise<SignInOutcome>;
  setupOwner: (input: SetupInput) => Promise<{ recoveryKey: string }>;
  recoverAccount: (input: RecoverInput) => Promise<{ recoveryKey: string }>;
  signOut: () => Promise<void>;
  replaceOwner: (owner: Owner) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
