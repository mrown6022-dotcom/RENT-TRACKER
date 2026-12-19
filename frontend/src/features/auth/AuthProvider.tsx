import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { tokenStore } from '../../auth/tokenStore';
import { getDeviceIdentity } from '../../lib/device';
import type { Owner } from '../../types/auth';
import * as authApi from './authApi';
import {
  AuthContext,
  type AuthContextValue,
  type AuthStatus,
  type RecoverInput,
  type SetupInput,
  type SignInInput,
  type SignInOutcome,
} from './auth-context';
import { clearPendingApproval, savePendingApproval } from './pendingStorage';

interface BootstrappedSession {
  accessToken: string;
  owner: Owner;
}

// Single-flight bootstrap so React StrictMode double-mounts never replay the
// refresh token (which would look like token reuse and revoke the session).
let bootstrapPromise: Promise<BootstrappedSession | null> | null = null;

function bootstrapSession(): Promise<BootstrappedSession | null> {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      try {
        const { accessToken } = await authApi.refreshSession();
        tokenStore.set(accessToken);
        const owner = await authApi.getMe();
        return { accessToken, owner };
      } catch {
        tokenStore.clear();
        return null;
      }
    })();
  }
  return bootstrapPromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [owner, setOwner] = useState<Owner | null>(null);
  const [setupRequired, setSetupRequired] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap(): Promise<void> {
      try {
        const result = await authApi.getSetupStatus();
        if (cancelled) {
          return;
        }
        setSetupRequired(result.setupRequired);

        if (result.setupRequired) {
          setOwner(null);
          setStatus('unauthenticated');
          return;
        }

        const session = await bootstrapSession();
        if (cancelled) {
          return;
        }
        if (session) {
          setOwner(session.owner);
          setStatus('authenticated');
        } else {
          setOwner(null);
          setStatus('unauthenticated');
        }
      } catch {
        if (!cancelled) {
          setOwner(null);
          setStatus('unauthenticated');
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (input: SignInInput): Promise<SignInOutcome> => {
    const result = await authApi.login({ ...input, device: getDeviceIdentity() });

    if (result.status === 'pending') {
      savePendingApproval({
        pendingToken: result.pendingToken,
        requestId: result.request.id,
        deviceName: result.device.name,
        expiresAt: result.request.expiresAt,
      });
      return { outcome: 'pending' };
    }

    tokenStore.set(result.accessToken);
    clearPendingApproval();
    setOwner(result.owner);
    setSetupRequired(false);
    setStatus('authenticated');
    return { outcome: 'authenticated' };
  }, []);

  const setupOwner = useCallback(async (input: SetupInput): Promise<{ recoveryKey: string }> => {
    const result = await authApi.register({ ...input, device: getDeviceIdentity() });
    tokenStore.set(result.accessToken);
    clearPendingApproval();
    setOwner(result.owner);
    setSetupRequired(false);
    setStatus('authenticated');
    return { recoveryKey: result.recoveryKey };
  }, []);

  const recoverAccount = useCallback(
    async (input: RecoverInput): Promise<{ recoveryKey: string }> => {
      const result = await authApi.recover({ ...input, device: getDeviceIdentity() });
      tokenStore.set(result.accessToken);
      clearPendingApproval();
      setOwner(result.owner);
      setSetupRequired(false);
      setStatus('authenticated');
      return { recoveryKey: result.recoveryKey };
    },
    [],
  );

  const signOut = useCallback(async (): Promise<void> => {
    try {
      await authApi.logout();
    } catch {
      // Local state is cleared even if the API is unreachable.
    }
    tokenStore.clear();
    clearPendingApproval();
    setOwner(null);
    setStatus('unauthenticated');
  }, []);

  const replaceOwner = useCallback((nextOwner: Owner): void => {
    setOwner(nextOwner);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      owner,
      setupRequired,
      signIn,
      setupOwner,
      recoverAccount,
      signOut,
      replaceOwner,
    }),
    [status, owner, setupRequired, signIn, setupOwner, recoverAccount, signOut, replaceOwner],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
