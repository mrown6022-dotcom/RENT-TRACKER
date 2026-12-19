import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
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

const emailField = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .pipe(z.email('Enter a valid email address'));

const passwordField = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

const setupSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    email: emailField,
    password: passwordField,
    confirmPassword: z.string().min(1, 'Confirm your password'),
    setupToken: z.string().trim().min(1, 'Setup token is required'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type SetupFormValues = z.infer<typeof setupSchema>;

export function SetupPage() {
  const navigate = useNavigate();
  const { status, setupRequired, setupOwner } = useAuth();
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetupFormValues>({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      setupToken: '',
    },
  });

  useEffect(() => {
    if (status === 'unauthenticated' && !setupRequired && !recoveryKey) {
      navigate('/login', { replace: true });
    }
  }, [status, setupRequired, recoveryKey, navigate]);

  if (status === 'loading') {
    return <FullPageLoader label="Preparing ROMA..." />;
  }

  if (recoveryKey) {
    return (
      <AuthLayout
        title="Your owner account is ready"
        subtitle="The setup token is now used and public registration is closed. Save the recovery key below before continuing."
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
        title="Owner account already set up"
        subtitle="ROMA is configured for a single owner and this browser is already signed in."
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <Button className="w-full" onClick={() => navigate('/dashboard', { replace: true })}>
            Open dashboard
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (status !== 'unauthenticated' || !setupRequired) {
    return <FullPageLoader label="Redirecting..." />;
  }

  async function onSubmit(values: SetupFormValues): Promise<void> {
    setServerError(null);
    try {
      const result = await setupOwner({
        name: values.name,
        email: values.email,
        password: values.password,
        setupToken: values.setupToken,
      });
      setRecoveryKey(result.recoveryKey);
    } catch (error) {
      setServerError(getErrorMessage(error));
    }
  }

  return (
    <AuthLayout
      title="Set up the owner account"
      subtitle="ROMA is private to a single property owner. This one-time setup requires the setup token from the server configuration. After this, public registration is closed."
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        noValidate
      >
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}

        <Input
          label="Owner name"
          autoComplete="name"
          placeholder="e.g. Ahmed Khan"
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="owner@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 10 characters"
          hint="Use at least 10 characters with a letter and a number."
          error={errors.password?.message}
          {...register('password')}
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Input
          label="Setup token"
          type="password"
          autoComplete="off"
          placeholder="One-time token from backend environment"
          hint="Set as SETUP_TOKEN in backend/.env. Never stored in git."
          error={errors.setupToken?.message}
          {...register('setupToken')}
        />

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Creating owner account...
            </>
          ) : (
            'Create owner account'
          )}
        </Button>
      </form>

      <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Already configured?{' '}
        <Link
          to="/login"
          className="font-semibold text-brand-700 hover:underline dark:text-brand-400"
        >
          Go to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
