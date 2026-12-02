'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

interface Me {
  id: string;
  displayName: string;
  roles: string[];
  mfaEnabled: boolean;
  mustChangePassword: boolean;
}

interface EducatorGroup {
  id: string;
  code: string;
  name: string | null;
  programName: string;
  periodName: string;
  classroom: string | null;
  maxCapacity: number;
  occupiedCount: number;
  availableSeats: number;
  status: string;
  schedule: Array<{ dayOfWeek: number; startTime: string; endTime: string; room: string | null }>;
}

interface GroupDetail {
  group: {
    id: string;
    code: string;
    name: string | null;
    programId: string;
    periodId: string;
    programName: string;
    classroom: string | null;
    maxCapacity: number;
    occupiedCount: number;
  };
  enrollments: Array<{ enrollmentId: string; studentName: string; documentNumber: string }>;
  indicators: Array<{ id: string; code: string; name: string }>;
  levels: Array<{ id: string; code: string; label: string; order: number }>;
  sessions: Session[];
  evaluations: Evaluation[];
}

interface Session {
  id: string;
  groupId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  topic: string | null;
}

interface Evaluation {
  id: string;
  enrollmentId: string;
  indicatorId: string;
  indicatorName: string;
  levelLabel: string;
  comment: string | null;
  status: 'DRAFT' | 'PUBLISHED';
  evaluatedAt: string;
}

interface RosterEntry {
  enrollmentId: string;
  studentName: string;
  documentNumber: string;
  status: 'PRESENT' | 'ABSENT' | 'JUSTIFIED' | 'LATE' | null;
  note: string | null;
  recordedAt: string | null;
}

interface AttendanceSummary {
  groupId: string;
  sessionCount: number;
  totalRecords: number;
  present: number;
  absent: number;
  justified: number;
  late: number;
  attendanceRate: number | null;
}

const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-200';
const labelClass = 'text-sm font-semibold text-stone-800';

const ATTENDANCE_LABEL: Record<string, string> = {
  PRESENT: 'Asistió',
  ABSENT: 'No asistió',
  JUSTIFIED: 'Justificada',
  LATE: 'Llegó tarde',
};

const DAY_LABEL = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export default function EducatorDashboardPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [groups, setGroups] = useState<EducatorGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [detail, setDetail] = useState<GroupDetail | null>(null);
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [roster, setRoster] = useState<RosterEntry[] | null>(null);
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadGroup = useCallback(async (groupId: string) => {
    const [groupDetail, attendance] = await Promise.all([
      apiFetch<GroupDetail>(`/api/v1/educator/groups/${groupId}`),
      apiFetch<AttendanceSummary>(`/api/v1/educator/groups/${groupId}/attendance`),
    ]);
    setDetail(groupDetail);
    setSummary(attendance);
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<Me>('/api/v1/auth/me')
      .then(async (user) => {
        if (!active) return;
        if (!user.roles.includes('EDUCATOR') && !user.roles.includes('ADMIN')) {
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
        const data = await apiFetch<EducatorGroup[]>('/api/v1/educator/groups');
        if (!active) return;
        setGroups(data);
        if (data[0]) {
          setSelectedGroupId(data[0].id);
          await loadGroup(data[0].id);
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.replace('/login');
          return;
        }
        if (active) {
          setMessage({
            type: 'error',
            text: err instanceof ApiError ? err.message : 'No fue posible cargar el panel docente.',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router, loadGroup]);

  async function selectGroup(groupId: string) {
    setSelectedGroupId(groupId);
    setDetail(null);
    setSummary(null);
    setRoster(null);
    setActiveSession(null);
    setMessage(null);
    try {
      await loadGroup(groupId);
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible cargar el grupo.',
      });
    }
  }

  async function createSession(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedGroupId) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setMessage(null);
    try {
      const session = await apiFetch<Session>(
        `/api/v1/educator/groups/${selectedGroupId}/sessions`,
        {
          method: 'POST',
          body: JSON.stringify({
            date: String(form.get('date') ?? ''),
            startTime: String(form.get('startTime') ?? ''),
            endTime: String(form.get('endTime') ?? ''),
            topic: String(form.get('topic') ?? '').trim() || null,
          }),
        },
      );
      formElement.reset();
      await loadGroup(selectedGroupId);
      setMessage({ type: 'success', text: `Sesión del ${session.date} creada o actualizada.` });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible crear la sesión.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function openSession(session: Session) {
    setBusy(true);
    setMessage(null);
    try {
      const data = await apiFetch<{ session: Session; roster: RosterEntry[] }>(
        `/api/v1/educator/sessions/${session.id}`,
      );
      setActiveSession(data.session);
      setRoster(data.roster);
      setDraft(
        Object.fromEntries(data.roster.map((entry) => [entry.enrollmentId, entry.status ?? 'PRESENT'])),
      );
      setNotes(
        Object.fromEntries(data.roster.map((entry) => [entry.enrollmentId, entry.note ?? ''])),
      );
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible cargar la sesión.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function saveAttendance(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeSession || !roster) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiFetch<{ saved: number; summary: AttendanceSummary }>(
        `/api/v1/educator/sessions/${activeSession.id}/attendance`,
        {
          method: 'POST',
          body: JSON.stringify({
            records: roster.map((entry) => ({
              enrollmentId: entry.enrollmentId,
              status: draft[entry.enrollmentId] ?? 'PRESENT',
              note: notes[entry.enrollmentId]?.trim() || null,
            })),
          }),
        },
      );
      setMessage({
        type: 'success',
        text: `Asistencia guardada para ${result.saved} estudiantes.`,
      });
      await openSession(activeSession);
      if (selectedGroupId) await loadGroup(selectedGroupId);
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible guardar la asistencia.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function createEvaluation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch('/api/v1/educator/evaluations', {
        method: 'POST',
        body: JSON.stringify({
          enrollmentId: String(form.get('enrollmentId') ?? ''),
          indicatorId: String(form.get('indicatorId') ?? ''),
          scaleLevelId: String(form.get('scaleLevelId') ?? ''),
          comment: String(form.get('comment') ?? '').trim() || null,
        }),
      });
      formElement.reset();
      if (selectedGroupId) await loadGroup(selectedGroupId);
      setMessage({ type: 'success', text: 'Evaluación guardada en borrador.' });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible guardar la evaluación.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function publishDrafts() {
    if (!detail) return;
    const ids = detail.evaluations.filter((item) => item.status === 'DRAFT').map((item) => item.id);
    if (ids.length === 0) {
      setMessage({ type: 'error', text: 'No hay evaluaciones en borrador para publicar.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiFetch<{ published: number }>('/api/v1/educator/evaluations/publish', {
        method: 'POST',
        body: JSON.stringify({ evaluationIds: ids }),
      });
      if (selectedGroupId) await loadGroup(selectedGroupId);
      setMessage({
        type: 'success',
        text: `${result.published} evaluaciones publicadas para estudiantes y acudientes.`,
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'No fue posible publicar las evaluaciones.',
      });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main id="contenido" className="mx-auto max-w-5xl px-4 py-12">
        <p className="text-stone-600">Cargando panel docente…</p>
      </main>
    );
  }

  return (
    <main id="contenido" className="mx-auto max-w-5xl px-4 py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-amber-800">Panel docente</p>
          <h1 className="text-3xl font-black">{me?.displayName ?? 'Docente'}</h1>
          <p className="mt-1 text-sm text-stone-600">
            Grupos, sesiones, asistencia y evaluación cualitativa.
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

      {groups.length === 0 ? (
        <p className="mt-6 rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600">
          Aún no tienes grupos asignados. La administración debe asignarte un grupo.
        </p>
      ) : (
        <>
          <section className="mt-6 rounded-xl border border-stone-200 bg-white p-6">
            <label className={labelClass}>
              Grupo asignado
              <select
                className={inputClass}
                value={selectedGroupId}
                onChange={(event) => void selectGroup(event.target.value)}
              >
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.programName} · {group.code} · {group.periodName}
                  </option>
                ))}
              </select>
            </label>

            {detail && (
              <div className="mt-4 grid gap-2 text-sm text-stone-700 sm:grid-cols-2">
                <p>
                  <strong>Salón:</strong> {detail.group.classroom ?? 'Por asignar'}
                </p>
                <p>
                  <strong>Cupos:</strong> {detail.group.occupiedCount}/{detail.group.maxCapacity}
                </p>
                <p className="sm:col-span-2">
                  <strong>Horario:</strong>{' '}
                  {groups
                    .find((group) => group.id === detail.group.id)
                    ?.schedule.map(
                      (item) =>
                        `${DAY_LABEL[item.dayOfWeek - 1] ?? item.dayOfWeek} ${item.startTime}–${item.endTime}`,
                    )
                    .join(', ') || 'Por asignar'}
                </p>
              </div>
            )}
          </section>

          {summary && (
            <section className="mt-4 rounded-xl border border-stone-200 bg-white p-6">
              <h2 className="text-lg font-bold">Resumen de asistencia</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
                <p>
                  <strong>{summary.sessionCount}</strong>
                  <br />
                  Sesiones
                </p>
                <p>
                  <strong>{summary.present}</strong>
                  <br />
                  Asistencias
                </p>
                <p>
                  <strong>{summary.absent}</strong>
                  <br />
                  Inasistencias
                </p>
                <p>
                  <strong>{summary.justified}</strong>
                  <br />
                  Justificadas
                </p>
                <p>
                  <strong>
                    {summary.attendanceRate === null ? '—' : `${summary.attendanceRate}%`}
                  </strong>
                  <br />
                  Tasa
                </p>
              </div>
            </section>
          )}

          <section className="mt-4 rounded-xl border border-stone-200 bg-white p-6">
            <h2 className="text-lg font-bold">Sesiones de clase</h2>
            <form className="mt-4 grid gap-3 sm:grid-cols-4" onSubmit={createSession}>
              <label className={labelClass}>
                Fecha
                <input className={inputClass} type="date" name="date" required />
              </label>
              <label className={labelClass}>
                Inicio
                <input className={inputClass} type="time" name="startTime" required />
              </label>
              <label className={labelClass}>
                Fin
                <input className={inputClass} type="time" name="endTime" required />
              </label>
              <label className={labelClass}>
                Tema (opcional)
                <input className={inputClass} name="topic" maxLength={300} />
              </label>
              <button
                type="submit"
                disabled={busy || !selectedGroupId}
                className="rounded-lg bg-lucy-ink px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-60 sm:col-span-4 sm:justify-self-start"
              >
                Crear o actualizar sesión
              </button>
            </form>

            {detail && detail.sessions.length > 0 && (
              <ul className="mt-5 divide-y divide-stone-200">
                {detail.sessions.map((session) => (
                  <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <span>
                      <strong>
                        {session.date} · {session.startTime}–{session.endTime}
                      </strong>
                      {session.topic ? ` — ${session.topic}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => void openSession(session)}
                      className="rounded-lg border border-stone-300 px-3 py-1 font-semibold hover:bg-stone-50"
                    >
                      Registrar asistencia
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {activeSession && roster && (
            <section className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-6">
              <h2 className="text-lg font-bold">
                Asistencia · {activeSession.date} ({activeSession.startTime}–{activeSession.endTime})
              </h2>
              <form className="mt-4 space-y-3" onSubmit={saveAttendance}>
                {roster.length === 0 ? (
                  <p className="text-sm text-stone-700">El grupo no tiene estudiantes matriculados.</p>
                ) : (
                  roster.map((entry) => (
                    <div
                      key={entry.enrollmentId}
                      className="grid gap-3 rounded-lg bg-white p-3 text-sm sm:grid-cols-3"
                    >
                      <div>
                        <p className="font-semibold">{entry.studentName}</p>
                        <p className="text-stone-600">{entry.documentNumber}</p>
                      </div>
                      <label className={labelClass}>
                        Estado
                        <select
                          className={inputClass}
                          value={draft[entry.enrollmentId] ?? 'PRESENT'}
                          onChange={(event) =>
                            setDraft((current) => ({
                              ...current,
                              [entry.enrollmentId]: event.target.value,
                            }))
                          }
                        >
                          {Object.entries(ATTENDANCE_LABEL).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className={labelClass}>
                        Nota (opcional)
                        <input
                          className={inputClass}
                          value={notes[entry.enrollmentId] ?? ''}
                          onChange={(event) =>
                            setNotes((current) => ({
                              ...current,
                              [entry.enrollmentId]: event.target.value,
                            }))
                          }
                          maxLength={500}
                        />
                      </label>
                    </div>
                  ))
                )}
                <button
                  type="submit"
                  disabled={busy || roster.length === 0}
                  className="rounded-lg bg-lucy-accent px-6 py-3 font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {busy ? 'Guardando…' : 'Guardar asistencia'}
                </button>
              </form>
            </section>
          )}

          {detail && (
            <section className="mt-4 rounded-xl border border-stone-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold">Evaluación cualitativa</h2>
                <button
                  type="button"
                  onClick={() => void publishDrafts()}
                  disabled={busy}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold hover:bg-stone-50 disabled:opacity-60"
                >
                  Publicar borradores
                </button>
              </div>

              {detail.enrollments.length === 0 || detail.indicators.length === 0 ? (
                <p className="mt-3 text-sm text-stone-600">
                  El grupo no tiene estudiantes o el programa no tiene indicadores configurados.
                </p>
              ) : (
                <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={createEvaluation}>
                  <label className={labelClass}>
                    Estudiante
                    <select className={inputClass} name="enrollmentId" required>
                      {detail.enrollments.map((enrollment) => (
                        <option key={enrollment.enrollmentId} value={enrollment.enrollmentId}>
                          {enrollment.studentName} · {enrollment.documentNumber}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={labelClass}>
                    Indicador
                    <select className={inputClass} name="indicatorId" required>
                      {detail.indicators.map((indicator) => (
                        <option key={indicator.id} value={indicator.id}>
                          {indicator.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={labelClass}>
                    Nivel
                    <select className={inputClass} name="scaleLevelId" required>
                      {detail.levels.map((level) => (
                        <option key={level.id} value={level.id}>
                          {level.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={labelClass}>
                    Comentario (opcional)
                    <input className={inputClass} name="comment" maxLength={2000} />
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-lucy-ink px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700 disabled:opacity-60 sm:col-span-2 sm:justify-self-start"
                  >
                    Guardar evaluación
                  </button>
                </form>
              )}

              {detail.evaluations.length > 0 && (
                <div className="mt-6 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-stone-200">
                        <th className="py-2 pr-3">Estudiante</th>
                        <th className="py-2 pr-3">Indicador</th>
                        <th className="py-2 pr-3">Nivel</th>
                        <th className="py-2 pr-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.evaluations.map((evaluation) => {
                        const student = detail.enrollments.find(
                          (enrollment) => enrollment.enrollmentId === evaluation.enrollmentId,
                        );
                        return (
                          <tr key={evaluation.id} className="border-b border-stone-100">
                            <td className="py-2 pr-3">{student?.studentName ?? '—'}</td>
                            <td className="py-2 pr-3">{evaluation.indicatorName}</td>
                            <td className="py-2 pr-3">{evaluation.levelLabel}</td>
                            <td className="py-2 pr-3">
                              {evaluation.status === 'PUBLISHED' ? 'Publicada' : 'Borrador'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
