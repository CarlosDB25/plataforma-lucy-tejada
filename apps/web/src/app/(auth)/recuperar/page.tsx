'use client';

import Link from 'next/link';
import { useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setLoading(true);

    const form = new FormData(event.currentTarget);
    try {
      const response = await apiFetch<{ message: string }>('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: String(form.get('email') ?? '') }),
      });
      setMessage(response.message);
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'No fue posible procesar la solicitud.',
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
        <h1 className="text-2xl font-black">Recuperar contraseña</h1>
        <p className="mt-2 text-sm text-stone-600">
          Escribe tu correo y te enviaremos un enlace para restablecer la contraseña.
        </p>
        <form className="mt-6 space-y-4" method="post" onSubmit={handleSubmit}>
          <label className="block text-sm font-semibold">
            Correo electrónico
            <input
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              type="email"
              name="email"
              autoComplete="email"
              required
            />
          </label>
          <button
            className="w-full rounded-lg bg-lucy-ink px-4 py-3 font-semibold text-white hover:bg-stone-700 disabled:opacity-60"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Enviando…' : 'Enviar enlace'}
          </button>
        </form>
        {message && (
          <p role="status" className="mt-4 rounded-lg bg-stone-100 p-3 text-sm text-stone-700">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}
