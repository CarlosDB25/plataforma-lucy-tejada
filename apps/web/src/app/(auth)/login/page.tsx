'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

interface LoginResponse {
  status: 'AUTHENTICATED' | 'MFA_REQUIRED' | 'PASSWORD_CHANGE_REQUIRED';
  challengeToken?: string;
  user?: {
    id: string;
    displayName: string;
    roles: string[];
  };
}

export default function LoginPage() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setLoading(true);

    const form = new FormData(event.currentTarget);
    try {
      const response = await apiFetch<LoginResponse>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: String(form.get('email') ?? ''),
          password: String(form.get('password') ?? ''),
        }),
      });

      if (response.status === 'MFA_REQUIRED' && response.challengeToken) {
        sessionStorage.setItem('lucy_mfa_challenge', response.challengeToken);
        router.push('/mfa');
        return;
      }

      if (response.status === 'PASSWORD_CHANGE_REQUIRED') {
        router.push('/cambiar-password');
        return;
      }

      const roles = response.user?.roles ?? [];
      router.push(
        roles.includes('ADMIN') ? '/admin' : roles.includes('EDUCATOR') ? '/docente' : '/mi-cuenta',
      );
    } catch (error) {
      setMessage(
        error instanceof ApiError
          ? error.message
          : 'No fue posible iniciar sesión. Verifica tus credenciales.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main id="contenido" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link className="text-sm font-semibold text-amber-800 underline" href="/">
        ← Volver al inicio
      </Link>
      <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-black">Ingresar a la plataforma</h1>
        <p className="mt-2 text-sm text-stone-600">
          Usa el correo y la contraseña enviados por el centro. En el primer ingreso deberás cambiar
          la clave temporal.
        </p>
        <form className="mt-6 space-y-4" method="post" onSubmit={handleSubmit}>
          <label className="block text-sm font-semibold">
            Correo electrónico
            <input
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              type="email"
              name="email"
              autoComplete="username"
              required
            />
          </label>
          <label className="block text-sm font-semibold">
            Contraseña
            <input
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button
            className="w-full rounded-lg bg-lucy-ink px-4 py-3 font-semibold text-white hover:bg-stone-700 disabled:opacity-60"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
        {message && (
          <p role="status" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {message}
          </p>
        )}
        <p className="mt-4 text-sm">
          <Link className="underline" href="/recuperar">
            Olvidé mi contraseña
          </Link>
        </p>
      </div>
    </main>
  );
}
