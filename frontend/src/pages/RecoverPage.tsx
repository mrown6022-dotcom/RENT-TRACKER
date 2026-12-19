import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Loader2, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { FullPageLoader } from '../features/auth/FullPageLoader';
import { RecoveryKeyCard } from '../features/auth/RecoveryKeyCard';
import { useAuth } from '../features/auth/useAuth';
import { AuthLayout } from '../layouts/AuthLayout';
import { getErrorMessage } from '../lib/api/errors';

const recoverSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .pipe(z.email('Enter a valid email address')),
    recoveryKey: z.string().trim().min(32, 'Enter the recovery key you saved').max(256),
    newPassword: z
      .string()
      .min(10, 'Password must be at least 10 characters')
      .max(128, 'Password must be at most 128 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RecoverFormValues = z.infer<typeof recoverSchema>;

export function RecoverPage() {
  const navigate = useNavigate();
  const { status, setupRequired, recoverAccount } = useAuth();
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RecoverFormValues>({
    resolver: zodResolver(recoverSchema),
    defaultValues: { email: '', recoveryKey: '', newPassword: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (status === 'unauthenticated' && setupRequired) {
      navigate('/setup', { replace: true });
    }
  }, [status, setupRequired, navigate]);

  if (status === 'loading') {
    return <FullPageLoader label="Checking setup status..." />;
  }

  if (recoveryKey) {
    return (
      <AuthLayout
        title="Account recovered"
        subtitle="Your previous devices and sessions were signed out. This device is now approved. Save your new recovery key — the old one no longer works."
      >
        <RecoveryKeyCard
          recoveryKey={recoveryKey}
          continueLabel="I saved it — open dashboard"
          onContinue={() => navigate('/dashboard', { replace: true })}
        />
      </AuthLayout>
    );
  }

  if (status === 'authenticated') {
    return (
      <AuthLayout
        title="Already signed in"
        subtitle="This browser already has an active owner session for ROMA."
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Button className="w-full" onClick={() => navigate('/dashboard', { replace: true })}>
            Open dashboard
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (setupRequired || status !== 'unauthenticated') {
    return <FullPageLoader label="Redirecting..." />;
  }

  async function onSubmit(values: RecoverFormValues): Promise<void> {
    setServerError(null);
    try {
      const result = await recoverAccount({
        email: values.email,
        recoveryKey: values.recoveryKey,
        newPassword: values.newPassword,
      });
      setRecoveryKey(result.recoveryKey);
    } catch (error) {
      setServerError(getErrorMessage(error));
    }
  }

  return (
    <AuthLayout
      title="Recover your account"
      subtitle="Use the recovery key you saved during setup. Recovery resets your password, signs out every device and approves this browser as the new owner device."
      footer={
        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline dark:text-brand-400"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to sign in
          </Link>
        </p>
      }
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        noValidate
      >
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}

        <Input
          label="Owner email"
          type="email"
          autoComplete="username"
          placeholder="owner@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Recovery key"
          placeholder="Paste the 64-character key you saved"
          autoComplete="off"
          error={errors.recoveryKey?.message}
          {...register('recoveryKey')}
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 10 characters"
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Alert tone="warning">
          Recovering signs out all previously approved devices. You will receive a new recovery key.
        </Alert>

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Recovering account...
            </>
          ) : (
            <>
              <RotateCcw className="size-4" aria-hidden="true" />
              Recover account
            </>
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}
