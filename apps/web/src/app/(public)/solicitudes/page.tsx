'use client';

import Link from 'next/link';
import { useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-200';

const labelClass = 'text-sm font-semibold text-stone-800';

const TYPE_LABEL: Record<string, string> = {
  ACCESS: 'Acceso a mis datos',
  RECTIFICATION: 'Rectificación o actualización',
  SUPPRESSION: 'Supresión de datos',
  REVOCATION: 'Revocatoria de la autorización',
};

const STATUS_LABEL: Record<string, string> = {
  RECEIVED: 'Recibida',
  IN_REVIEW: 'En revisión',
  RESOLVED: 'Resuelta',
  REJECTED: 'Rechazada',
};

interface CreatedRequest {
  id: string;
  status: string;
  receivedAt: string;
  dueAt: string | null;
  message: string;
}

interface RequestStatus {
  id: string;
  status: string;
  type: string;
  receivedAt: string;
  dueAt: string | null;
  resolvedAt: string | null;
}

function formatDate(value: string | null): string {
  if (!value) return 'sin fecha';
  return new Date(value).toLocaleDateString('es-CO', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function DataRequestsPage() {
  const [created, setCreated] = useState<CreatedRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lookupId, setLookupId] = useState('');
  const [lookup, setLookup] = useState<RequestStatus | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setCreated(null);
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim();

    setSubmitting(true);
    try {
      const response = await apiFetch<CreatedRequest>('/api/v1/public/data-requests', {
        method: 'POST',
        body: JSON.stringify({
          type: value('type'),
          description: value('description'),
          requesterEmail: value('requesterEmail'),
          requesterDocumentNumber: value('requesterDocumentNumber'),
        }),
      });
      setCreated(response);
      setLookupId(response.id);
      event.currentTarget.reset();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No fue posible radicar la solicitud. Intenta de nuevo o escribe a datos@lucytejada.local.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLookupError(null);
    setLookup(null);
    try {
      const response = await apiFetch<RequestStatus>(
        `/api/v1/public/data-requests/${encodeURIComponent(lookupId.trim())}`,
      );
      setLookup(response);
    } catch (err) {
      setLookupError(
        err instanceof ApiError && err.status === 404
          ? 'No encontramos una solicitud con ese radicado.'
          : 'No fue posible consultar el estado. Verifica el radicado e intenta de nuevo.',
      );
    }
  }

  return (
    <main id="contenido" className="mx-auto max-w-3xl px-4 py-12">
      <Link className="text-sm font-semibold text-amber-800 underline" href="/">
        ← Volver al inicio
      </Link>
      <h1 className="mt-6 text-3xl font-black">Solicitudes de datos personales</h1>
      <p className="mt-3 text-stone-700">
        Aquí puedes solicitar acceso, rectificación, supresión o revocación de la autorización sobre
        tus datos personales. Si el titular es menor de edad, la solicitud debe presentarla su
        acudiente autorizado. El centro responde consultas en un plazo máximo de 10 días hábiles y
        reclamos en un plazo máximo de 15 días hábiles.
      </p>

      {created && (
        <div
          role="status"
          className="mt-6 rounded-xl border border-green-200 bg-green-50 p-5 text-sm text-green-900"
        >
          <p className="font-bold">Solicitud radicada</p>
          <p className="mt-1">{created.message}</p>
          <p className="mt-2">
            Radicado: <strong className="break-all">{created.id}</strong>
          </p>
          <p>
            Fecha límite estimada: <strong>{formatDate(created.dueAt)}</strong>
          </p>
        </div>
      )}

      <form
        className="mt-8 space-y-4 rounded-xl border border-stone-200 bg-white p-6"
        onSubmit={handleSubmit}
      >
        <h2 className="text-lg font-bold">Radicar una solicitud</h2>

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}

        <label className={labelClass}>
          Tipo de solicitud
          <select className={inputClass} name="type" required defaultValue="ACCESS">
            {Object.entries(TYPE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Documento de identidad del titular
            <input className={inputClass} name="requesterDocumentNumber" required minLength={3} />
          </label>
          <label className={labelClass}>
            Correo de contacto
            <input className={inputClass} type="email" name="requesterEmail" required />
          </label>
        </div>

        <label className={labelClass}>
          Descripción de la solicitud
          <textarea
            className={`${inputClass} min-h-32`}
            name="description"
            required
            minLength={10}
            maxLength={2000}
            placeholder="Describe con claridad qué datos solicitas, corriges o deseas suprimir."
          />
        </label>

        <p className="text-xs text-stone-600">
          Al enviar aceptas que el centro trate estos datos únicamente para atender tu solicitud,
          conforme al{' '}
          <Link className="underline" href="/privacidad">
            aviso de privacidad
          </Link>
          .
        </p>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-lucy-accent px-6 py-3 font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Radicando…' : 'Radicar solicitud'}
        </button>
      </form>

      <form
        className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-6"
        onSubmit={handleLookup}
      >
        <h2 className="text-lg font-bold">Consultar el estado de una solicitud</h2>
        <label className={labelClass}>
          Radicado
          <input
            className={inputClass}
            value={lookupId}
            onChange={(event) => setLookupId(event.target.value)}
            required
            placeholder="Identificador recibido al radicar"
          />
        </label>
        {lookupError && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {lookupError}
          </p>
        )}
        {lookup && (
          <div className="rounded-lg bg-stone-50 p-4 text-sm text-stone-700">
            <p>
              Estado: <strong>{STATUS_LABEL[lookup.status] ?? lookup.status}</strong>
            </p>
            <p>Tipo: {TYPE_LABEL[lookup.type] ?? lookup.type}</p>
            <p>Recibida: {formatDate(lookup.receivedAt)}</p>
            <p>Fecha límite: {formatDate(lookup.dueAt)}</p>
            {lookup.resolvedAt && <p>Resuelta: {formatDate(lookup.resolvedAt)}</p>}
          </div>
        )}
        <button
          type="submit"
          className="rounded-lg border border-stone-300 bg-white px-6 py-3 font-semibold hover:bg-stone-50"
        >
          Consultar
        </button>
      </form>
    </main>
  );
}
