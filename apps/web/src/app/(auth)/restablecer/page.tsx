'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

function ResetForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setLoading(true);

    const form = new FormData(event.currentTarget);
    try {
      const response = await apiFetch<{ message: string }>('/api/v1/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          token,
          newPassword: String(form.get('newPassword') ?? ''),
          confirmPassword: String(form.get('confirmPassword') ?? ''),
        }),
      });
      setDone(true);
      setMessage(response.message);
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'No fue posible restablecer la contraseña.',
      );
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
        El enlace no incluye un token válido. Solicita uno nuevo.
      </p>
    );
  }

  return (
    <>
      <form className="mt-6 space-y-4" method="post" onSubmit={handleSubmit}>
        <label className="block text-sm font-semibold">
          Nueva contraseña
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            type="password"
            name="newPassword"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </label>
        <label className="block text-sm font-semibold">
          Confirmar nueva contraseña
          <input
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </label>
        <button
          className="w-full rounded-lg bg-lucy-ink px-4 py-3 font-semibold text-white hover:bg-stone-700 disabled:opacity-60"
          type="submit"
          disabled={loading}
        >
          {loading ? 'Guardando…' : 'Restablecer contraseña'}
        </button>
      </form>
      {message && (
        <p
          role="status"
          className={`mt-4 rounded-lg p-3 text-sm ${
            done ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
          }`}
        >
          {message}
        </p>
      )}
      {done && (
        <p className="mt-4 text-sm">
          <Link className="underline" href="/login">
            Ir al ingreso
          </Link>
        </p>
      )}
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <main id="contenido" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link className="text-sm font-semibold text-amber-800 underline" href="/login">
        ← Volver al ingreso
      </Link>
      <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-black">Restablecer contraseña</h1>
        <Suspense fallback={<p className="mt-4 text-sm text-stone-600">Cargando…</p>}>
          <ResetForm />
        </Suspense>
      </div>
    </main>
  );
}
