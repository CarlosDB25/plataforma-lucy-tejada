'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

export default function ChangePasswordPage() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setLoading(true);

    const form = new FormData(event.currentTarget);
    try {
      await apiFetch('/api/v1/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: String(form.get('currentPassword') ?? ''),
          newPassword: String(form.get('newPassword') ?? ''),
          confirmPassword: String(form.get('confirmPassword') ?? ''),
        }),
      });
      router.push('/mi-cuenta');
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'No fue posible cambiar la contraseña.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main id="contenido" className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link className="text-sm font-semibold text-amber-800 underline" href="/mi-cuenta">
        ← Volver a mi cuenta
      </Link>
      <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-black">Cambiar contraseña</h1>
        <p className="mt-2 text-sm text-stone-600">
          Mínimo 12 caracteres, con mayúscula, minúscula, número y carácter especial.
        </p>
        <form className="mt-6 space-y-4" method="post" onSubmit={handleSubmit}>
          <label className="block text-sm font-semibold">
            Contraseña actual
            <input
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              type="password"
              name="currentPassword"
              autoComplete="current-password"
              required
            />
          </label>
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
            {loading ? 'Guardando…' : 'Guardar contraseña'}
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
