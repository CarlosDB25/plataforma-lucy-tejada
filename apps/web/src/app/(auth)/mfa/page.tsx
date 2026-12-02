'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

interface MfaResponse {
  status: 'AUTHENTICATED' | 'PASSWORD_CHANGE_REQUIRED';
}

export default function MfaPage() {
  const router = useRouter();
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const stored = sessionStorage.getItem('lucy_mfa_challenge');
    if (!stored) {
      router.replace('/login');
      return;
    }
    setChallengeToken(stored);
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challengeToken) return;
    setMessage(null);
    setLoading(true);

    const form = new FormData(event.currentTarget);
    try {
      const response = await apiFetch<MfaResponse>('/api/v1/auth/mfa/verify', {
        method: 'POST',
        body: JSON.stringify({
          challengeToken,
          code: String(form.get('code') ?? '').trim(),
        }),
      });
      sessionStorage.removeItem('lucy_mfa_challenge');
      if (response.status === 'PASSWORD_CHANGE_REQUIRED') {
        router.push('/cambiar-password');
        return;
      }
      try {
        const me = await apiFetch<{ roles: string[] }>('/api/v1/auth/me');
        router.push(
          me.roles.includes('ADMIN')
            ? '/admin'
            : me.roles.includes('EDUCATOR')
              ? '/docente'
              : '/mi-cuenta',
        );
      } catch {
        router.push('/mi-cuenta');
      }
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'No fue posible verificar el código.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main id="contenido" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link className="text-sm font-semibold text-amber-800 underline" href="/login">
        ← Volver al ingreso
      </Link>
      <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-black">Verificación en dos pasos</h1>
        <p className="mt-2 text-sm text-stone-600">
          Abre tu aplicación de autenticación e ingresa el código de 6 dígitos.
        </p>
        <form className="mt-6 space-y-4" method="post" onSubmit={handleSubmit}>
          <label className="block text-sm font-semibold">
            Código de verificación
            <input
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-center text-lg tracking-[0.4em]"
              type="text"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
            />
          </label>
          <button
            className="w-full rounded-lg bg-lucy-ink px-4 py-3 font-semibold text-white hover:bg-stone-700 disabled:opacity-60"
            type="submit"
            disabled={loading || !challengeToken}
          >
            {loading ? 'Verificando…' : 'Verificar'}
          </button>
        </form>
        {message && (
          <p role="status" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}
