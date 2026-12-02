'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiError, type ApiErrorBody } from '@/lib/api';
import { StructurePanel } from '@/components/admin/StructurePanel';

interface Me {
  displayName: string;
  roles: string[];
  mfaEnabled: boolean;
  mustChangePassword: boolean;
}

interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  documentNumber: string;
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
  roles: string[];
  mustChangePassword: boolean;
  createdAt: string;
}

interface AuditItem {
  id: string;
  eventType: string;
  actorUserId: string | null;
  actorRole: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  result: string;
  createdAt: string;
}

interface AuditResponse {
  items: AuditItem[];
  page: number;
  pageSize: number;
  total: number;
}

interface OccupancyRow {
  groupId: string;
  groupCode: string;
  programName: string;
  periodName: string;
  maxCapacity: number;
  occupiedCount: number;
  availableSeats: number;
  occupancyRate: number;
  status: string;
}

interface AttendanceRow {
  groupId: string;
  groupCode: string;
  programName: string;
  sessionCount: number;
  totalRecords: number;
  present: number;
  absent: number;
  justified: number;
  late: number;
  attendanceRate: number | null;
}

interface OutboxItem {
  id: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  createdAt: string;
  processedAt: string | null;
  notifications: Array<{
    id: string;
    recipientEmail: string;
    templateCode: string;
    status: string;
    error: string | null;
    sentAt: string | null;
    createdAt: string;
  }>;
}

interface DataRequestItem {
  id: string;
  type: string;
  description: string;
  status: 'RECEIVED' | 'IN_REVIEW' | 'RESOLVED' | 'REJECTED';
  requesterEmail: string | null;
  requesterDocumentNumber: string | null;
  receivedAt: string;
  dueAt: string | null;
  resolvedAt: string | null;
  resolution: string | null;
}

type Tab = 'users' | 'structure' | 'audit' | 'reports' | 'outbox' | 'requests';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'users', label: 'Usuarios' },
  { id: 'structure', label: 'Estructura' },
  { id: 'audit', label: 'Auditoría' },
  { id: 'reports', label: 'Reportes' },
  { id: 'outbox', label: 'Notificaciones' },
  { id: 'requests', label: 'Hábeas data' },
];

const ROLE_LABEL: Record<string, string> = {
  STUDENT: 'Estudiante',
  GUARDIAN: 'Acudiente',
  EDUCATOR: 'Educador',
  ADMIN: 'Administrador',
};

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Activo',
  INACTIVE: 'Inactivo',
  LOCKED: 'Bloqueado',
};

const REQUEST_STATUS_LABEL: Record<string, string> = {
  RECEIVED: 'Recibida',
  IN_REVIEW: 'En revisión',
  RESOLVED: 'Resuelta',
  REJECTED: 'Rechazada',
};

const REQUEST_TYPE_LABEL: Record<string, string> = {
  ACCESS: 'Acceso',
  RECTIFICATION: 'Rectificación',
  SUPPRESSION: 'Supresión',
  REVOCATION: 'Revocatoria',
};

const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-200';
const labelClass = 'text-sm font-semibold text-stone-800';
const buttonClass =
  'rounded-lg border border-stone-300 bg-white px-3 py-1 text-sm font-semibold hover:bg-stone-50 disabled:opacity-60';

function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [tab, setTab] = useState<Tab>('users');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [audit, setAudit] = useState<AuditResponse | null>(null);
  const [auditForm, setAuditForm] = useState({
    eventType: '',
    actorUserId: '',
    entityType: '',
    from: '',
    to: '',
  });
  const [auditQuery, setAuditQuery] = useState({
    eventType: '',
    actorUserId: '',
    entityType: '',
    from: '',
    to: '',
  });
  const [auditPage, setAuditPage] = useState(1);
  const [occupancy, setOccupancy] = useState<OccupancyRow[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [requests, setRequests] = useState<DataRequestItem[]>([]);

  const notifyError = useCallback((err: unknown, fallback: string) => {
    setMessage({ type: 'error', text: err instanceof ApiError ? err.message : fallback });
  }, []);

  const loadUsers = useCallback(async () => {
    setUsers(await apiFetch<AdminUser[]>('/api/v1/admin/users'));
  }, []);

  const loadAudit = useCallback(
    async (
      page: number,
      query: { eventType: string; actorUserId: string; entityType: string; from: string; to: string },
    ) => {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (query.eventType.trim()) params.set('eventType', query.eventType.trim());
      if (query.actorUserId.trim()) params.set('actorUserId', query.actorUserId.trim());
      if (query.entityType.trim()) params.set('entityType', query.entityType.trim());
      if (query.from) params.set('from', new Date(`${query.from}T00:00:00`).toISOString());
      if (query.to) params.set('to', new Date(`${query.to}T23:59:59`).toISOString());
      setAudit(await apiFetch<AuditResponse>(`/api/v1/admin/audit?${params.toString()}`));
    },
    [],
  );

  const loadReports = useCallback(async () => {
    const [occupancyData, attendanceData] = await Promise.all([
      apiFetch<OccupancyRow[]>('/api/v1/admin/reports/occupancy'),
      apiFetch<AttendanceRow[]>('/api/v1/admin/reports/attendance'),
    ]);
    setOccupancy(occupancyData);
    setAttendance(attendanceData);
  }, []);

  const downloadCsv = useCallback(
    async (path: string, fallbackName: string, label: string) => {
      setBusy(true);
      try {
        const response = await fetch(path, { credentials: 'include' });
        if (!response.ok) {
          let body: ApiErrorBody = {};
          try {
            body = (await response.json()) as ApiErrorBody;
          } catch {
            body = { message: response.statusText };
          }
          throw new ApiError(response.status, body);
        }
        const blob = await response.blob();
        const header = response.headers.get('content-disposition') ?? '';
        const match = /filename="?([^";]+)"?/.exec(header);
        const filename = match?.[1] ?? fallbackName;
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
        setMessage({ type: 'success', text: `${label} descargado en formato CSV.` });
      } catch (err) {
        notifyError(err, `No fue posible exportar ${label.toLowerCase()}.`);
      } finally {
        setBusy(false);
      }
    },
    [notifyError],
  );

  const loadOutbox = useCallback(async () => {
    setOutbox(await apiFetch<OutboxItem[]>('/api/v1/admin/outbox'));
  }, []);

  const loadRequests = useCallback(async () => {
    setRequests(await apiFetch<DataRequestItem[]>('/api/v1/admin/data-requests'));
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<Me>('/api/v1/auth/me')
      .then((user) => {
        if (!active) return;
        if (!user.roles.includes('ADMIN')) {
          router.replace('/mi-cuenta');
          return;
        }
        if (user.mustChangePassword) {
          router.replace('/cambiar-password');
          return;
        }
        if (!user.mfaEnabled) {
          router.replace('/mi-cuenta');
          return;
        }
        setMe(user);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.replace('/login');
          return;
        }
        if (active) notifyError(err, 'No fue posible cargar el panel administrativo.');
      });
    return () => {
      active = false;
    };
  }, [router, notifyError]);

  useEffect(() => {
    if (!me) return;
    const load = async () => {
      try {
        if (tab === 'users') await loadUsers();
        if (tab === 'reports') await loadReports();
        if (tab === 'outbox') await loadOutbox();
        if (tab === 'requests') await loadRequests();
      } catch (err) {
        notifyError(err, 'No fue posible cargar la información de esta sección.');
      }
    };
    void load();
  }, [me, tab, loadUsers, loadReports, loadOutbox, loadRequests, notifyError]);

  useEffect(() => {
    if (!me || tab !== 'audit') return;
    void loadAudit(auditPage, auditQuery).catch((err) =>
      notifyError(err, 'No fue posible consultar la auditoría.'),
    );
  }, [me, tab, auditPage, auditQuery, loadAudit, notifyError]);

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const roles = form.getAll('roles').map(String);
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch('/api/v1/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          documentType: String(form.get('documentType') ?? ''),
          documentNumber: String(form.get('documentNumber') ?? '').trim(),
          firstName: String(form.get('firstName') ?? '').trim(),
          lastName: String(form.get('lastName') ?? '').trim(),
          birthDate: String(form.get('birthDate') ?? ''),
          gender: String(form.get('gender') ?? ''),
          email: String(form.get('email') ?? '').trim(),
          phone: String(form.get('phone') ?? '').trim(),
          address: String(form.get('address') ?? '').trim(),
          neighborhood: String(form.get('neighborhood') ?? '').trim(),
          roles,
        }),
      });
      formElement.reset();
      await loadUsers();
      setMessage({
        type: 'success',
        text: 'Usuario creado. Las credenciales temporales se envían por correo.',
      });
    } catch (err) {
      notifyError(err, 'No fue posible crear el usuario.');
    } finally {
      setBusy(false);
    }
  }

  async function updateUser(id: string, patch: { status?: string; roles?: string[] }) {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/api/v1/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await loadUsers();
      setMessage({ type: 'success', text: 'Usuario actualizado.' });
    } catch (err) {
      notifyError(err, 'No fue posible actualizar el usuario.');
    } finally {
      setBusy(false);
    }
  }

  async function retryOutbox(id: string) {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/api/v1/admin/outbox/${id}/retry`, { method: 'POST' });
      await loadOutbox();
      setMessage({ type: 'success', text: 'Evento reencolado para envío.' });
    } catch (err) {
      notifyError(err, 'No fue posible reintentar el envío.');
    } finally {
      setBusy(false);
    }
  }

  async function updateRequest(
    id: string,
    status: string,
    resolution: string,
  ) {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/api/v1/admin/data-requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, resolution: resolution.trim() || null }),
      });
      await loadRequests();
      setMessage({ type: 'success', text: 'Solicitud actualizada.' });
    } catch (err) {
      notifyError(err, 'No fue posible actualizar la solicitud.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="contenido" className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-amber-800">Panel administrativo</p>
          <h1 className="text-3xl font-black">{me?.displayName ?? 'Administración'}</h1>
          <p className="mt-1 text-sm text-stone-600">
            Usuarios, estructura académica, auditoría, reportes, notificaciones y hábeas data.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link className="font-semibold text-amber-800 underline" href="/mi-cuenta">
            Mi cuenta
          </Link>
          <Link className="font-semibold text-amber-800 underline" href="/">
            Inicio
          </Link>
        </div>
      </div>

      <nav aria-label="Secciones" className="mt-6 flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => {
              setTab(item.id);
              setMessage(null);
            }}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              tab === item.id
                ? 'bg-lucy-ink text-white'
                : 'border border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {message && (
        <p
          role="status"
          className={`mt-4 rounded-lg p-3 text-sm ${
            message.type === 'success' ? 'bg-green-50 text-green-900' : 'bg-red-50 text-red-800'
          }`}
        >
          {message.text}
        </p>
      )}

      {tab === 'structure' && <StructurePanel />}

      {tab === 'users' && (
        <section className="mt-4 space-y-4">
          <details className="rounded-xl border border-stone-200 bg-white p-6">
            <summary className="cursor-pointer text-lg font-bold">Crear usuario</summary>
            <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={createUser}>
              <label className={labelClass}>
                Tipo de documento
                <select className={inputClass} name="documentType" required defaultValue="CC">
                  <option value="CC">Cédula de ciudadanía</option>
                  <option value="TI">Tarjeta de identidad</option>
                  <option value="CE">Cédula de extranjería</option>
                  <option value="PA">Pasaporte</option>
                  <option value="RC">Registro civil</option>
                </select>
              </label>
              <label className={labelClass}>
                Número de documento
                <input className={inputClass} name="documentNumber" required />
              </label>
              <label className={labelClass}>
                Nombres
                <input className={inputClass} name="firstName" required />
              </label>
              <label className={labelClass}>
                Apellidos
                <input className={inputClass} name="lastName" required />
              </label>
              <label className={labelClass}>
                Fecha de nacimiento
                <input className={inputClass} type="date" name="birthDate" required />
              </label>
              <label className={labelClass}>
                Género
                <select className={inputClass} name="gender" required defaultValue="PREFER_NOT_TO_SAY">
                  <option value="FEMALE">Femenino</option>
                  <option value="MALE">Masculino</option>
                  <option value="NON_BINARY">No binario</option>
                  <option value="PREFER_NOT_TO_SAY">Prefiero no responder</option>
                  <option value="OTHER">Otro</option>
                </select>
              </label>
              <label className={labelClass}>
                Correo electrónico
                <input className={inputClass} type="email" name="email" required />
              </label>
              <label className={labelClass}>
                Teléfono
                <input className={inputClass} type="tel" name="phone" required />
              </label>
              <label className={labelClass}>
                Dirección
                <input className={inputClass} name="address" required />
              </label>
              <label className={labelClass}>
                Barrio
                <input className={inputClass} name="neighborhood" required />
              </label>
              <fieldset className="sm:col-span-2">
                <legend className={labelClass}>Roles</legend>
                <div className="mt-2 flex flex-wrap gap-4 text-sm">
                  {Object.entries(ROLE_LABEL).map(([role, label]) => (
                    <label key={role} className="flex items-center gap-2">
                      <input type="checkbox" name="roles" value={role} />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-lucy-accent px-6 py-3 font-semibold text-white hover:bg-amber-800 disabled:opacity-60 sm:col-span-2 sm:justify-self-start"
              >
                Crear usuario y enviar credenciales
              </button>
            </form>
          </details>

          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white p-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2 pr-3">Nombre</th>
                  <th className="py-2 pr-3">Correo</th>
                  <th className="py-2 pr-3">Documento</th>
                  <th className="py-2 pr-3">Roles</th>
                  <th className="py-2 pr-3">Estado</th>
                  <th className="py-2 pr-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b border-stone-100 align-top">
                    <td className="py-2 pr-3 font-semibold">{user.displayName}</td>
                    <td className="py-2 pr-3">{user.email}</td>
                    <td className="py-2 pr-3">{user.documentNumber}</td>
                    <td className="py-2 pr-3">
                      {user.roles.map((role) => ROLE_LABEL[role] ?? role).join(', ')}
                    </td>
                    <td className="py-2 pr-3">{STATUS_LABEL[user.status] ?? user.status}</td>
                    <td className="py-2 pr-3">
                      <details>
                        <summary className="cursor-pointer font-semibold text-amber-800">
                          Editar
                        </summary>
                        <div className="mt-2 space-y-2">
                          <select
                            className={inputClass}
                            defaultValue={user.status}
                            onChange={(event) =>
                              void updateUser(user.id, { status: event.target.value })
                            }
                          >
                            {Object.entries(STATUS_LABEL).map(([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ))}
                          </select>
                          <div className="flex flex-wrap gap-2 text-xs">
                            {Object.entries(ROLE_LABEL).map(([role, label]) => (
                              <button
                                key={role}
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  const next = user.roles.includes(role)
                                    ? user.roles.filter((item) => item !== role)
                                    : [...user.roles, role];
                                  if (next.length > 0) void updateUser(user.id, { roles: next });
                                }}
                                className={`rounded-full px-2 py-1 font-semibold ${
                                  user.roles.includes(role)
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-stone-100 text-stone-600'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && (
              <p className="py-4 text-sm text-stone-600">No hay usuarios registrados.</p>
            )}
          </div>
        </section>
      )}

      {tab === 'audit' && (
        <section className="mt-4 rounded-xl border border-stone-200 bg-white p-6">
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
            onSubmit={(event) => {
              event.preventDefault();
              setAuditPage(1);
              setAuditQuery({ ...auditForm });
            }}
          >
            <label className={labelClass}>
              Tipo de evento
              <input
                className={inputClass}
                value={auditForm.eventType}
                onChange={(event) =>
                  setAuditForm((current) => ({ ...current, eventType: event.target.value }))
                }
                placeholder="enrollment.created"
              />
            </label>
            <label className={labelClass}>
              ID del actor
              <input
                className={inputClass}
                value={auditForm.actorUserId}
                onChange={(event) =>
                  setAuditForm((current) => ({ ...current, actorUserId: event.target.value }))
                }
                placeholder="UUID del usuario"
              />
            </label>
            <label className={labelClass}>
              Entidad
              <input
                className={inputClass}
                value={auditForm.entityType}
                onChange={(event) =>
                  setAuditForm((current) => ({ ...current, entityType: event.target.value }))
                }
                placeholder="Enrollment"
              />
            </label>
            <label className={labelClass}>
              Desde
              <input
                className={inputClass}
                type="date"
                value={auditForm.from}
                onChange={(event) =>
                  setAuditForm((current) => ({ ...current, from: event.target.value }))
                }
              />
            </label>
            <label className={labelClass}>
              Hasta
              <input
                className={inputClass}
                type="date"
                value={auditForm.to}
                onChange={(event) =>
                  setAuditForm((current) => ({ ...current, to: event.target.value }))
                }
              />
            </label>
            <div className="flex gap-2 lg:col-span-5">
              <button type="submit" className={buttonClass}>
                Filtrar
              </button>
              <button
                type="button"
                className={buttonClass}
                onClick={() => {
                  const empty = { eventType: '', actorUserId: '', entityType: '', from: '', to: '' };
                  setAuditForm(empty);
                  setAuditQuery(empty);
                  setAuditPage(1);
                }}
              >
                Limpiar
              </button>
            </div>
          </form>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2 pr-3">Evento</th>
                  <th className="py-2 pr-3">Acción</th>
                  <th className="py-2 pr-3">Entidad</th>
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {audit?.items.map((item) => (
                  <tr key={item.id} className="border-b border-stone-100">
                    <td className="py-2 pr-3">{formatDate(item.createdAt)}</td>
                    <td className="py-2 pr-3 font-mono text-xs">{item.eventType}</td>
                    <td className="py-2 pr-3">{item.action}</td>
                    <td className="py-2 pr-3">{item.entityType ?? '—'}</td>
                    <td className="py-2 pr-3">{item.actorRole ?? 'sistema'}</td>
                    <td className="py-2 pr-3">{item.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {audit && audit.items.length === 0 && (
              <p className="py-4 text-sm text-stone-600">Sin eventos para el filtro indicado.</p>
            )}
          </div>

          {audit && (
            <div className="mt-4 flex items-center gap-3 text-sm">
              <button
                type="button"
                className={buttonClass}
                disabled={auditPage <= 1}
                onClick={() => setAuditPage((page) => Math.max(1, page - 1))}
              >
                Anterior
              </button>
              <span>
                Página {audit.page} · {audit.total} eventos
              </span>
              <button
                type="button"
                className={buttonClass}
                disabled={auditPage * audit.pageSize >= audit.total}
                onClick={() => setAuditPage((page) => page + 1)}
              >
                Siguiente
              </button>
            </div>
          )}
        </section>
      )}

      {tab === 'reports' && (
        <section className="mt-4 space-y-4">
          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Ocupación por grupo</h2>
              <button
                type="button"
                className={buttonClass}
                disabled={busy}
                onClick={() =>
                  void downloadCsv(
                    '/api/v1/admin/reports/occupancy/export',
                    'ocupacion.csv',
                    'Reporte de ocupación',
                  )
                }
              >
                Descargar CSV
              </button>
            </div>
            <table className="mt-3 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2 pr-3">Programa</th>
                  <th className="py-2 pr-3">Grupo</th>
                  <th className="py-2 pr-3">Periodo</th>
                  <th className="py-2 pr-3">Cupos</th>
                  <th className="py-2 pr-3">Ocupados</th>
                  <th className="py-2 pr-3">Disponibles</th>
                  <th className="py-2 pr-3">Ocupación</th>
                </tr>
              </thead>
              <tbody>
                {occupancy.map((row) => (
                  <tr key={row.groupId} className="border-b border-stone-100">
                    <td className="py-2 pr-3">{row.programName}</td>
                    <td className="py-2 pr-3">{row.groupCode}</td>
                    <td className="py-2 pr-3">{row.periodName}</td>
                    <td className="py-2 pr-3">{row.maxCapacity}</td>
                    <td className="py-2 pr-3">{row.occupiedCount}</td>
                    <td className="py-2 pr-3">{row.availableSeats}</td>
                    <td className="py-2 pr-3">{row.occupancyRate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {occupancy.length === 0 && (
              <p className="py-4 text-sm text-stone-600">Aún no hay grupos configurados.</p>
            )}
          </div>

          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Asistencia por grupo</h2>
              <button
                type="button"
                className={buttonClass}
                disabled={busy}
                onClick={() =>
                  void downloadCsv(
                    '/api/v1/admin/reports/attendance/export',
                    'asistencia.csv',
                    'Reporte de asistencia',
                  )
                }
              >
                Descargar CSV
              </button>
            </div>
            <table className="mt-3 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200">
                  <th className="py-2 pr-3">Programa</th>
                  <th className="py-2 pr-3">Grupo</th>
                  <th className="py-2 pr-3">Sesiones</th>
                  <th className="py-2 pr-3">Registros</th>
                  <th className="py-2 pr-3">Presentes</th>
                  <th className="py-2 pr-3">Ausentes</th>
                  <th className="py-2 pr-3">Tasa</th>
                </tr>
              </thead>
              <tbody>
                {attendance.map((row) => (
                  <tr key={row.groupId} className="border-b border-stone-100">
                    <td className="py-2 pr-3">{row.programName}</td>
                    <td className="py-2 pr-3">{row.groupCode}</td>
                    <td className="py-2 pr-3">{row.sessionCount}</td>
                    <td className="py-2 pr-3">{row.totalRecords}</td>
                    <td className="py-2 pr-3">{row.present}</td>
                    <td className="py-2 pr-3">{row.absent}</td>
                    <td className="py-2 pr-3">
                      {row.attendanceRate === null ? '—' : `${row.attendanceRate}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {attendance.length === 0 && (
              <p className="py-4 text-sm text-stone-600">Aún no hay registros de asistencia.</p>
            )}
          </div>
        </section>
      )}

      {tab === 'outbox' && (
        <section className="mt-4 space-y-3">
          {outbox.map((event) => (
            <article key={event.id} className="rounded-xl border border-stone-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-semibold">{event.eventType}</p>
                  <p className="mt-1 text-xs text-stone-600">
                    {event.aggregateType} · {event.aggregateId}
                  </p>
                  <p className="mt-1 text-xs text-stone-600">
                    Creado: {formatDate(event.createdAt)} · Intentos: {event.attempts}/
                    {event.maxAttempts} · Estado: <strong>{event.status}</strong>
                  </p>
                  {event.lastError && (
                    <p className="mt-1 text-xs text-red-700">Último error: {event.lastError}</p>
                  )}
                </div>
                {event.status !== 'SENT' && (
                  <button
                    type="button"
                    className={buttonClass}
                    disabled={busy}
                    onClick={() => void retryOutbox(event.id)}
                  >
                    Reintentar
                  </button>
                )}
              </div>

              {event.notifications.length > 0 && (
                <ul className="mt-3 space-y-1 border-t border-stone-100 pt-3 text-xs text-stone-700">
                  {event.notifications.map((notification) => (
                    <li key={notification.id}>
                      {formatDate(notification.createdAt)} · {notification.recipientEmail} ·{' '}
                      {notification.templateCode} · <strong>{notification.status}</strong>
                      {notification.error ? ` — ${notification.error}` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
          {outbox.length === 0 && (
            <p className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
              No hay eventos de notificación.
            </p>
          )}
        </section>
      )}

      {tab === 'requests' && (
        <section className="mt-4 space-y-3">
          {requests.map((request) => (
            <article key={request.id} className="rounded-xl border border-stone-200 bg-white p-5">
              <p className="text-sm font-semibold">
                {REQUEST_TYPE_LABEL[request.type] ?? request.type} ·{' '}
                {REQUEST_STATUS_LABEL[request.status] ?? request.status}
              </p>
              <p className="mt-1 text-xs text-stone-600">
                Recibida: {formatDate(request.receivedAt)} · Límite: {formatDate(request.dueAt)}
              </p>
              <p className="mt-1 text-xs text-stone-600">
                Contacto: {request.requesterEmail ?? 'sin correo'} · Documento:{' '}
                {request.requesterDocumentNumber ?? 'sin documento'}
              </p>
              <p className="mt-2 text-sm text-stone-700">{request.description}</p>
              <p className="mt-1 break-all font-mono text-xs text-stone-500">{request.id}</p>
              <form
                className="mt-3 grid gap-2 sm:grid-cols-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  void updateRequest(
                    request.id,
                    String(form.get('status') ?? request.status),
                    String(form.get('resolution') ?? ''),
                  );
                }}
              >
                <label className={labelClass}>
                  Estado
                  <select className={inputClass} name="status" defaultValue={request.status}>
                    {Object.entries(REQUEST_STATUS_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={`${labelClass} sm:col-span-2`}>
                  Respuesta al ciudadano
                  <input
                    className={inputClass}
                    name="resolution"
                    defaultValue={request.resolution ?? ''}
                    maxLength={2000}
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-lucy-ink px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-60 sm:justify-self-start"
                >
                  Guardar
                </button>
              </form>
            </article>
          ))}
          {requests.length === 0 && (
            <p className="rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
              No hay solicitudes de hábeas data.
            </p>
          )}
        </section>
      )}
    </main>
  );
}
