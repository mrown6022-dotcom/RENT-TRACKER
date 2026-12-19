import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Loader2, LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../features/auth/useAuth';
import { AuthLayout } from '../layouts/AuthLayout';
import { getErrorMessage } from '../lib/api/errors';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Password is required').max(128),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginFormValues): Promise<void> {
    setServerError(null);
    try {
      const result = await signIn(values);
      if (result.outcome === 'pending') {
        navigate('/device-pending');
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (error) {
      setServerError(getErrorMessage(error));
    }
  }

  return (
    <AuthLayout
      title="Sign in to ROMA"
      subtitle="Private access for the property owner. If this browser has not been approved yet, signing in sends a device request for approval."
      footer={
        <div className="space-y-3 text-center text-xs text-slate-500 dark:text-slate-400">
          <p className="flex items-center justify-center gap-1.5">
            <LockKeyhole className="size-3.5" aria-hidden="true" />
            Only the single owner account can access rental records.
          </p>
          <p>
            Forgot your password or lost a device?{' '}
            <Link
              to="/recover"
              className="font-semibold text-brand-700 hover:underline dark:text-brand-400"
            >
              Recover with your recovery key
            </Link>
          </p>
        </div>
      }
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        noValidate
      >
        {serverError ? <Alert tone="error">{serverError}</Alert> : null}

        <Input
          label="Email address"
          type="email"
          autoComplete="username"
          placeholder="owner@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Signing in...
            </>
          ) : (
            <>
              <KeyRound className="size-4" aria-hidden="true" />
              Sign in
            </>
          )}
        </Button>

        <p className="text-center text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
          Five failed attempts temporarily lock sign-in for 15 minutes.
        </p>
      </form>
    </AuthLayout>
  );
}
