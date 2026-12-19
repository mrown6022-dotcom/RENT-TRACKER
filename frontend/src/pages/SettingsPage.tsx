import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { PageHeader } from '../components/ui/PageHeader';
import * as authApi from '../features/auth/authApi';
import { RecoveryKeyCard } from '../features/auth/RecoveryKeyCard';
import { useAuth } from '../features/auth/useAuth';
import { getApiError, getErrorMessage } from '../lib/api/errors';
import { formatDate, formatDateTime } from '../lib/format';

const emailField = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .pipe(z.email('Enter a valid email address'));

const newPasswordField = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: emailField,
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required').max(128),
    newPassword: newPasswordField,
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const recoverySchema = z.object({
  password: z.string().min(1, 'Password is required').max(128),
});

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;
type RecoveryValues = z.infer<typeof recoverySchema>;

function ProfileSection() {
  const { owner, replaceOwner } = useAuth();
  const [success, setSuccess] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: owner?.name ?? '', email: owner?.email ?? '' },
  });

  async function onSubmit(values: ProfileValues): Promise<void> {
    setSuccess(null);
    setServerError(null);
    try {
      const updated = await authApi.updateProfile(values);
      replaceOwner(updated);
      setSuccess('Profile updated.');
    } catch (error) {
      const apiError = getApiError(error);
      setServerError(apiError.message);
      if (apiError.fields?.email) {
        setError('email', { type: 'server', message: apiError.fields.email[0] ?? 'Invalid email' });
      }
    }
  }

  return (
    <Card>
      <h2 className="font-semibold text-slate-900 dark:text-white">Owner profile</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Your name and sign-in email. There is only one owner account.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        {success ? <Alert tone="success">{success}</Alert> : null}

        <Input
          label="Name"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Saving...
            </>
          ) : (
            'Save profile'
          )}
        </Button>
      </form>
    </Card>
  );
}

function PasswordSection() {
  const [success, setSuccess] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  async function onSubmit(values: PasswordValues): Promise<void> {
    setSuccess(null);
    setServerError(null);
    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      reset();
      setSuccess('Password updated. Every other session was signed out.');
    } catch (error) {
      setServerError(getErrorMessage(error));
    }
  }

  return (
    <Card>
      <h2 className="font-semibold text-slate-900 dark:text-white">Change password</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Changing your password signs out all other sessions. This device stays signed in.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}
        {success ? <Alert tone="success">{success}</Alert> : null}

        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 10 characters with a letter and a number."
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Updating password...
            </>
          ) : (
            'Update password'
          )}
        </Button>
      </form>
    </Card>
  );
}

function RecoveryKeySection() {
  const [newRecoveryKey, setNewRecoveryKey] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RecoveryValues>({
    resolver: zodResolver(recoverySchema),
    defaultValues: { password: '' },
  });

  async function onSubmit(values: RecoveryValues): Promise<void> {
    setServerError(null);
    try {
      const result = await authApi.rotateRecoveryKey({ password: values.password });
      setNewRecoveryKey(result.recoveryKey);
      reset();
    } catch (error) {
      setServerError(getErrorMessage(error));
    }
  }

  return (
    <Card>
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
          <KeyRound className="size-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">Recovery key</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            The recovery key is the only way to reset your password if you lose access to all
            approved devices. Generating a new key immediately invalidates the old one.
          </p>
        </div>
      </div>

      {newRecoveryKey ? (
        <div className="mt-5">
          <RecoveryKeyCard
            recoveryKey={newRecoveryKey}
            continueLabel="I saved the new key"
            onContinue={() => setNewRecoveryKey(null)}
          />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
          {serverError ? <Alert tone="error">{serverError}</Alert> : null}

          <Input
            label="Confirm your password to generate a new key"
            type="password"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />

          <Button type="submit" variant="secondary" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Generating...
              </>
            ) : (
              <>
                <KeyRound className="size-4" aria-hidden="true" />
                Generate new recovery key
              </>
            )}
          </Button>
        </form>
      )}
    </Card>
  );
}

function AccountOverview() {
  const { owner } = useAuth();
  if (!owner) {
    return null;
  }

  return (
    <Card>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-base font-bold text-white">
            {owner.name.trim().charAt(0).toUpperCase() || 'O'}
          </div>
          <div className="min-w-0">
            <h2 className="font-semibold text-slate-900 dark:text-white">{owner.name}</h2>
            <p className="truncate text-sm text-slate-500 dark:text-slate-400">{owner.email}</p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Owner since {formatDate(owner.createdAt)} · Last sign-in{' '}
              {formatDateTime(owner.lastLoginAt)}
            </p>
          </div>
        </div>
        <Link
          to="/devices"
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:self-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ShieldCheck className="size-4" aria-hidden="true" />
          Devices &amp; access
        </Link>
      </div>
    </Card>
  );
}

export function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Manage your owner account, password and recovery key. Appearance and notification preferences arrive with later phases."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileSection />
        <PasswordSection />
        <div className="lg:col-span-2">
          <RecoveryKeySection />
        </div>
        <div className="lg:col-span-2">
          <AccountOverview />
        </div>
      </div>
    </>
  );
}
