'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

interface Me {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  permissions: string[];
  mfaEnabled: boolean;
  mustChangePassword: boolean;
}

const ROLE_LABEL: Record<string, string> = {
  STUDENT: 'Estudiante',
  GUARDIAN: 'Acudiente',
  EDUCATOR: 'Educador',
  ADMIN: 'Administración',
};

export default function MyAccountPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [mfaMessage, setMfaMessage] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Me>('/api/v1/auth/me')
      .then(setMe)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.replace('/login');
          return;
        }
        setError(err instanceof ApiError ? err.message : 'No fue posible cargar tu cuenta.');
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function logout() {
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
    }
  }

  async function startMfaSetup() {
    setMfaMessage(null);
    try {
      const setup = await apiFetch<{ secret: string; otpauthUrl: string }>(
        '/api/v1/auth/mfa/setup',
        { method: 'POST' },
      );
      setMfaSetup(setup);
    } catch (err) {
      setMfaMessage(err instanceof ApiError ? err.message : 'No fue posible iniciar MFA.');
    }
  }

  async function enableMfa(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMfaMessage(null);
    try {
      const result = await apiFetch<{ recoveryCodes: string[] }>('/api/v1/auth/mfa/enable', {
        method: 'POST',
        body: JSON.stringify({ code: String(form.get('code') ?? '').trim() }),
      });
      setRecoveryCodes(result.recoveryCodes);
      setMfaSetup(null);
      setMe((current) => (current ? { ...current, mfaEnabled: true } : current));
    } catch (err) {
      setMfaMessage(err instanceof ApiError ? err.message : 'No fue posible activar MFA.');
    }
  }

  if (loading) {
    return (
      <main id="contenido" className="mx-auto max-w-3xl px-4 py-12">
        <p className="text-stone-600">Cargando tu cuenta…</p>
      </main>
    );
  }

  if (error || !me) {
    return (
      <main id="contenido" className="mx-auto max-w-3xl px-4 py-12">
        <p className="rounded-lg bg-red-50 p-4 text-red-800">{error ?? 'Sesión no válida.'}</p>
        <Link className="mt-4 inline-block underline" href="/login">
          Ir al ingreso
        </Link>
      </main>
    );
  }

  return (
    <main id="contenido" className="mx-auto max-w-3xl px-4 py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-amber-800">Mi cuenta</p>
          <h1 className="text-3xl font-black">{me.displayName}</h1>
          <p className="mt-1 text-sm text-stone-600">{me.email}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="self-start rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-stone-50"
        >
          Cerrar sesión
        </button>
      </div>

      <section className="mt-8 rounded-xl border border-stone-200 bg-white p-6">
        <h2 className="text-lg font-bold">Roles</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {me.roles.map((role) => (
            <li
              key={role}
              className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-900"
            >
              {ROLE_LABEL[role] ?? role}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 rounded-xl border border-stone-200 bg-white p-6">
        <h2 className="text-lg font-bold">Seguridad</h2>
        <p className="mt-2 text-sm text-stone-600">
          Verificación en dos pasos:{' '}
          <strong>{me.mfaEnabled ? 'activada' : 'no configurada'}</strong>
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold hover:bg-stone-50"
            href="/cambiar-password"
          >
            Cambiar contraseña
          </Link>
          {!me.mfaEnabled && (
            <button
              type="button"
              onClick={startMfaSetup}
              className="rounded-lg bg-lucy-ink px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700"
            >
              Configurar MFA
            </button>
          )}
        </div>

        {mfaSetup && (
          <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
            <p className="font-semibold">1. Agrega esta cuenta en tu app de autenticación</p>
            <p className="mt-2 break-all font-mono text-xs">{mfaSetup.secret}</p>
            <p className="mt-2 break-all text-xs text-stone-600">{mfaSetup.otpauthUrl}</p>
            <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={enableMfa}>
              <label className="text-sm font-semibold">
                Código de 6 dígitos
                <input
                  className="mt-1 block w-40 rounded-lg border border-stone-300 px-3 py-2 text-center tracking-[0.3em]"
                  name="code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                />
              </label>
              <button
                type="submit"
                className="rounded-lg bg-lucy-accent px-4 py-2 font-semibold text-white hover:bg-amber-800"
              >
                Activar MFA
              </button>
            </form>
          </div>
        )}

        {recoveryCodes && (
          <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-900">
            <p className="font-semibold">Guarda estos códigos de recuperación</p>
            <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-xs">
              {recoveryCodes.map((code) => (
                <li key={code}>{code}</li>
              ))}
            </ul>
          </div>
        )}

        {mfaMessage && (
          <p role="status" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {mfaMessage}
          </p>
        )}
      </section>

      <section className="mt-4 rounded-xl border border-stone-200 bg-white p-6">
        <h2 className="text-lg font-bold">Próximos pasos</h2>
        <p className="mt-2 text-sm text-stone-600">
          La consulta de matrícula, asistencia y evaluación se habilita en las siguientes fases
          (MVP-02 a MVP-05). Por ahora esta cuenta confirma que la autenticación y el control de
          acceso funcionan.
        </p>
        <Link className="mt-4 inline-block text-sm font-semibold text-amber-800 underline" href="/">
          Volver al inicio
        </Link>
      </section>
    </main>
  );
}
