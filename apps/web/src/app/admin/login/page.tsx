'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError, api } from '@/services/api';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});
type LoginForm = z.infer<typeof schema>;

export default function AdminLoginPage() {
  const router = useRouter();
  const { user, loading, refresh } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (!loading && user) {
      router.replace('/admin');
    }
  }, [loading, user, router]);

  async function onSubmit(values: LoginForm) {
    setServerError(null);
    try {
      await api.login(values);
      await refresh();
      router.replace('/admin');
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Unable to sign in right now. Please try again.');
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-canvas px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="eyebrow">DawaiDesk</p>
          <h1 className="heading-editorial mt-2 text-3xl font-normal">Pharmacy Administration</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Sign in with your authorised pharmacy administrator account.
          </p>
        </div>

        <Card>
          <CardContent className="p-6">
            {serverError ? (
              <Alert tone="danger" className="mb-5">
                {serverError}
              </Alert>
            ) : null}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <Field id="email" label="Email address" error={errors.email?.message} required>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="owner@pharmacy.example"
                  aria-invalid={Boolean(errors.email)}
                  {...register('email')}
                />
              </Field>

              <Field id="password" label="Password" error={errors.password?.message} required>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  {...register('password')}
                />
              </Field>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-ink-muted">
          <Link href="/" className="underline underline-offset-4 hover:text-ink">
            Return to public pharmacy website
          </Link>
        </p>
      </div>
    </div>
  );
}
