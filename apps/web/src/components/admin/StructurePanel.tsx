'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

interface CatalogProgram {
  id: string;
  code: string;
  name: string;
  active: boolean;
}

interface CatalogPeriod {
  id: string;
  name: string;
  status: string;
}

interface CatalogEducator {
  id: string;
  displayName: string;
  employeeCode: string | null;
  email: string | null;
  status: string;
}

interface CatalogOptions {
  programs: CatalogProgram[];
  periods: CatalogPeriod[];
  educators: CatalogEducator[];
}

interface PeriodRow {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  enrollmentStartAt: string;
  enrollmentEndAt: string;
  status: string;
  groupCount: number;
}

interface ScheduleItem {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string | null;
}

interface GroupRow {
  id: string;
  code: string;
  name: string | null;
  classroom: string | null;
  maxCapacity: number;
  occupiedCount: number;
  availableSeats: number;
  status: string;
  program: { id: string; code: string; name: string };
  period: { id: string; name: string; status: string };
  educator: { id: string; displayName: string } | null;
  schedules: ScheduleItem[];
}

type SlotForm = { dayOfWeek: string; startTime: string; endTime: string; room: string };

const PERIOD_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Borrador',
  ENROLLMENT_OPEN: 'Matrícula abierta',
  ENROLLMENT_CLOSED: 'Matrícula cerrada',
  ACTIVE: 'Activo',
  FINISHED: 'Finalizado',
  ARCHIVED: 'Archivado',
};

const GROUP_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Borrador',
  OPEN: 'Abierto',
  FULL: 'Lleno',
  CLOSED: 'Cerrado',
  CANCELLED: 'Cancelado',
};

const DAY_LABEL: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};

const PERIOD_STATUSES = Object.keys(PERIOD_STATUS_LABEL);
const GROUP_STATUSES = Object.keys(GROUP_STATUS_LABEL);

const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-200';
const labelClass = 'text-sm font-semibold text-stone-800';
const buttonClass =
  'rounded-lg border border-stone-300 bg-white px-3 py-1 text-sm font-semibold hover:bg-stone-50 disabled:opacity-60';
const primaryButtonClass =
  'rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-60';

const emptySlot: SlotForm = { dayOfWeek: '6', startTime: '08:00', endTime: '10:00', room: '' };

function toIsoLocal(value: string): string {
  return new Date(value).toISOString();
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString('es-CO', { dateStyle: 'medium' });
}

function scheduleSummary(schedules: ScheduleItem[]): string {
  if (schedules.length === 0) return 'Sin horario';
  return schedules
    .map(
      (slot) =>
        `${DAY_LABEL[slot.dayOfWeek] ?? slot.dayOfWeek} ${slot.startTime}–${slot.endTime}${
          slot.room ? ` (${slot.room})` : ''
        }`,
    )
    .join(' · ');
}

function slotsToForm(schedules: ScheduleItem[]): SlotForm[] {
  if (schedules.length === 0) return [{ ...emptySlot }];
  return schedules.map((slot) => ({
    dayOfWeek: String(slot.dayOfWeek),
    startTime: slot.startTime,
    endTime: slot.endTime,
    room: slot.room ?? '',
  }));
}

function formToSlots(slots: SlotForm[]) {
  return slots.map((slot) => ({
    dayOfWeek: Number(slot.dayOfWeek),
    startTime: slot.startTime,
    endTime: slot.endTime,
    room: slot.room.trim() || null,
  }));
}

export function StructurePanel() {
  const [options, setOptions] = useState<CatalogOptions | null>(null);
  const [periods, setPeriods] = useState<PeriodRow[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [periodFilter, setPeriodFilter] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  const [periodForm, setPeriodForm] = useState({
    name: '',
    startDate: '',
    endDate: '',
    enrollmentStartAt: '',
    enrollmentEndAt: '',
  });

  const [groupForm, setGroupForm] = useState({
    programId: '',
    periodId: '',
    code: '',
    name: '',
    classroom: '',
    maxCapacity: '20',
    educatorId: '',
    status: 'DRAFT',
  });
  const [groupSlots, setGroupSlots] = useState<SlotForm[]>([{ ...emptySlot }]);

  const [editing, setEditing] = useState<GroupRow | null>(null);
  const [editForm, setEditForm] = useState({
    code: '',
    name: '',
    classroom: '',
    maxCapacity: '',
    educatorId: '',
    status: 'DRAFT',
  });
  const [editSlots, setEditSlots] = useState<SlotForm[]>([{ ...emptySlot }]);

  const notifyError = useCallback((err: unknown, fallback: string) => {
    setMessage({ type: 'error', text: err instanceof ApiError ? err.message : fallback });
  }, []);

  const loadBase = useCallback(async () => {
    const [optionsResponse, periodsResponse] = await Promise.all([
      apiFetch<CatalogOptions>('/api/v1/admin/catalog-options'),
      apiFetch<PeriodRow[]>('/api/v1/admin/periods'),
    ]);
    setOptions(optionsResponse);
    setPeriods(periodsResponse);
  }, []);

  const loadGroups = useCallback(async (periodId: string) => {
    const params = new URLSearchParams();
    if (periodId) params.set('periodId', periodId);
    const query = params.toString();
    setGroups(await apiFetch<GroupRow[]>(`/api/v1/admin/groups${query ? `?${query}` : ''}`));
  }, []);

  useEffect(() => {
    loadBase().catch((err) => notifyError(err, 'No fue posible cargar la estructura académica.'));
  }, [loadBase, notifyError]);

  useEffect(() => {
    loadGroups(periodFilter).catch((err) =>
      notifyError(err, 'No fue posible cargar los grupos.'),
    );
  }, [loadGroups, periodFilter, notifyError]);

  async function createPeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch('/api/v1/admin/periods', {
        method: 'POST',
        body: JSON.stringify({
          name: periodForm.name.trim(),
          startDate: periodForm.startDate,
          endDate: periodForm.endDate,
          enrollmentStartAt: toIsoLocal(periodForm.enrollmentStartAt),
          enrollmentEndAt: toIsoLocal(periodForm.enrollmentEndAt),
        }),
      });
      setPeriodForm({
        name: '',
        startDate: '',
        endDate: '',
        enrollmentStartAt: '',
        enrollmentEndAt: '',
      });
      await loadBase();
      setMessage({ type: 'success', text: 'Periodo creado.' });
    } catch (err) {
      notifyError(err, 'No fue posible crear el periodo.');
    } finally {
      setBusy(false);
    }
  }

  async function changePeriodStatus(id: string, status: string) {
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/api/v1/admin/periods/${id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      await loadBase();
      setMessage({ type: 'success', text: 'Estado del periodo actualizado.' });
    } catch (err) {
      notifyError(err, 'No fue posible actualizar el periodo.');
    } finally {
      setBusy(false);
    }
  }

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch('/api/v1/admin/groups', {
        method: 'POST',
        body: JSON.stringify({
          programId: groupForm.programId,
          periodId: groupForm.periodId,
          code: groupForm.code.trim(),
          name: groupForm.name.trim() || null,
          classroom: groupForm.classroom.trim() || null,
          educatorId: groupForm.educatorId || null,
          maxCapacity: Number(groupForm.maxCapacity),
          status: groupForm.status,
          schedules: formToSlots(groupSlots),
        }),
      });
      setGroupForm((current) => ({
        ...current,
        code: '',
        name: '',
        classroom: '',
      }));
      setGroupSlots([{ ...emptySlot }]);
      await Promise.all([loadGroups(periodFilter), loadBase()]);
      setMessage({ type: 'success', text: 'Grupo creado con su horario.' });
    } catch (err) {
      notifyError(err, 'No fue posible crear el grupo.');
    } finally {
      setBusy(false);
    }
  }

  function startEditing(group: GroupRow) {
    setEditing(group);
    setEditForm({
      code: group.code,
      name: group.name ?? '',
      classroom: group.classroom ?? '',
      maxCapacity: String(group.maxCapacity),
      educatorId: group.educator?.id ?? '',
      status: group.status,
    });
    setEditSlots(slotsToForm(group.schedules));
    setMessage(null);
  }

  async function saveGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/api/v1/admin/groups/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          code: editForm.code.trim(),
          name: editForm.name.trim() || null,
          classroom: editForm.classroom.trim() || null,
          educatorId: editForm.educatorId || null,
          maxCapacity: Number(editForm.maxCapacity),
          status: editForm.status,
          schedules: formToSlots(editSlots),
        }),
      });
      setEditing(null);
      await loadGroups(periodFilter);
      setMessage({ type: 'success', text: 'Grupo actualizado.' });
    } catch (err) {
      notifyError(err, 'No fue posible actualizar el grupo.');
    } finally {
      setBusy(false);
    }
  }

  function updateSlot(
    slots: SlotForm[],
    setSlots: (value: SlotForm[]) => void,
    index: number,
    patch: Partial<SlotForm>,
  ) {
    setSlots(slots.map((slot, position) => (position === index ? { ...slot, ...patch } : slot)));
  }

  function slotEditor(
    slots: SlotForm[],
    setSlots: (value: SlotForm[]) => void,
    legend: string,
  ) {
    return (
      <fieldset className="rounded-lg border border-stone-200 p-3">
        <legend className="px-1 text-sm font-semibold">{legend}</legend>
        <div className="space-y-3">
          {slots.map((slot, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-5 sm:items-end">
              <label className={labelClass}>
                Día
                <select
                  className={inputClass}
                  value={slot.dayOfWeek}
                  onChange={(event) =>
                    updateSlot(slots, setSlots, index, { dayOfWeek: event.target.value })
                  }
                >
                  {Object.entries(DAY_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                Inicio
                <input
                  className={inputClass}
                  type="time"
                  value={slot.startTime}
                  onChange={(event) =>
                    updateSlot(slots, setSlots, index, { startTime: event.target.value })
                  }
                  required
                />
              </label>
              <label className={labelClass}>
                Fin
                <input
                  className={inputClass}
                  type="time"
                  value={slot.endTime}
                  onChange={(event) =>
                    updateSlot(slots, setSlots, index, { endTime: event.target.value })
                  }
                  required
                />
              </label>
              <label className={labelClass}>
                Salón
                <input
                  className={inputClass}
                  value={slot.room}
                  onChange={(event) =>
                    updateSlot(slots, setSlots, index, { room: event.target.value })
                  }
                  placeholder="Salón 1"
                />
              </label>
              <button
                type="button"
                className={buttonClass}
                onClick={() => setSlots(slots.filter((_, position) => position !== index))}
                disabled={slots.length === 1}
              >
                Quitar
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className={`${buttonClass} mt-3`}
          onClick={() => setSlots([...slots, { ...emptySlot }])}
        >
          Agregar horario
        </button>
      </fieldset>
    );
  }

  return (
    <section className="mt-4 space-y-6">
      <div aria-live="polite" role="status">
        {message && (
          <p
            className={`rounded-lg border px-4 py-3 text-sm font-semibold ${
              message.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {message.text}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-6">
        <h2 className="text-xl font-black">Periodos académicos</h2>
        <p className="mt-1 text-sm text-stone-600">
          Abre la matrícula creando el periodo y cambiando su estado a «Matrícula abierta».
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                <th className="py-2">Periodo</th>
                <th className="py-2">Fechas</th>
                <th className="py-2">Grupos</th>
                <th className="py-2">Estado</th>
              </tr>
            </thead>
            <tbody>
              {periods.map((period) => (
                <tr key={period.id} className="border-b border-stone-100">
                  <td className="py-2 font-semibold">{period.name}</td>
                  <td className="py-2 text-stone-600">
                    {formatDate(period.startDate)} – {formatDate(period.endDate)}
                  </td>
                  <td className="py-2">{period.groupCount}</td>
                  <td className="py-2">
                    <label className="sr-only" htmlFor={`period-status-${period.id}`}>
                      Estado del periodo {period.name}
                    </label>
                    <select
                      id={`period-status-${period.id}`}
                      className="rounded-lg border border-stone-300 px-2 py-1 text-sm"
                      value={period.status}
                      disabled={busy}
                      onChange={(event) => void changePeriodStatus(period.id, event.target.value)}
                    >
                      {PERIOD_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {PERIOD_STATUS_LABEL[status]}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {periods.length === 0 && (
            <p className="py-4 text-sm text-stone-600">Todavía no hay periodos creados.</p>
          )}
        </div>

        <form className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={createPeriod}>
          <label className={`${labelClass} lg:col-span-2`}>
            Nombre
            <input
              className={inputClass}
              value={periodForm.name}
              onChange={(event) =>
                setPeriodForm((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="2028-1"
              required
            />
          </label>
          <label className={labelClass}>
            Inicio
            <input
              className={inputClass}
              type="date"
              value={periodForm.startDate}
              onChange={(event) =>
                setPeriodForm((current) => ({ ...current, startDate: event.target.value }))
              }
              required
            />
          </label>
          <label className={labelClass}>
            Fin
            <input
              className={inputClass}
              type="date"
              value={periodForm.endDate}
              onChange={(event) =>
                setPeriodForm((current) => ({ ...current, endDate: event.target.value }))
              }
              required
            />
          </label>
          <div />
          <label className={`${labelClass} lg:col-span-2`}>
            Apertura de matrícula
            <input
              className={inputClass}
              type="datetime-local"
              value={periodForm.enrollmentStartAt}
              onChange={(event) =>
                setPeriodForm((current) => ({
                  ...current,
                  enrollmentStartAt: event.target.value,
                }))
              }
              required
            />
          </label>
          <label className={`${labelClass} lg:col-span-2`}>
            Cierre de matrícula
            <input
              className={inputClass}
              type="datetime-local"
              value={periodForm.enrollmentEndAt}
              onChange={(event) =>
                setPeriodForm((current) => ({
                  ...current,
                  enrollmentEndAt: event.target.value,
                }))
              }
              required
            />
          </label>
          <div className="flex items-end">
            <button type="submit" className={primaryButtonClass} disabled={busy}>
              Crear periodo
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">Grupos y horarios</h2>
            <p className="mt-1 text-sm text-stone-600">
              Cupos, docente asignado y horarios. Los grupos abiertos aparecen en la inscripción
              pública.
            </p>
          </div>
          <label className={labelClass}>
            Filtrar por periodo
            <select
              className={inputClass}
              value={periodFilter}
              onChange={(event) => setPeriodFilter(event.target.value)}
            >
              <option value="">Todos</option>
              {periods.map((period) => (
                <option key={period.id} value={period.id}>
                  {period.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase text-stone-500">
                <th className="py-2">Grupo</th>
                <th className="py-2">Programa / periodo</th>
                <th className="py-2">Cupos</th>
                <th className="py-2">Docente</th>
                <th className="py-2">Estado</th>
                <th className="py-2">Horario</th>
                <th className="py-2">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
                <tr key={group.id} className="border-b border-stone-100 align-top">
                  <td className="py-2 font-semibold">
                    {group.code}
                    {group.name ? <span className="block text-xs text-stone-500">{group.name}</span> : null}
                  </td>
                  <td className="py-2 text-stone-600">
                    {group.program.name}
                    <span className="block text-xs">{group.period.name}</span>
                  </td>
                  <td className="py-2">
                    {group.occupiedCount}/{group.maxCapacity}
                  </td>
                  <td className="py-2">
                    {group.educator?.displayName ?? (
                      <span className="text-stone-500">Sin asignar</span>
                    )}
                  </td>
                  <td className="py-2">{GROUP_STATUS_LABEL[group.status] ?? group.status}</td>
                  <td className="py-2 text-stone-600">{scheduleSummary(group.schedules)}</td>
                  <td className="py-2">
                    <button
                      type="button"
                      className={buttonClass}
                      onClick={() => startEditing(group)}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {groups.length === 0 && (
            <p className="py-4 text-sm text-stone-600">No hay grupos para este filtro.</p>
          )}
        </div>

        {editing && (
          <form className="mt-6 space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4" onSubmit={saveGroup}>
            <h3 className="text-lg font-bold">Editar grupo {editing.code}</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className={labelClass}>
                Código
                <input
                  className={inputClass}
                  value={editForm.code}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, code: event.target.value }))
                  }
                  required
                />
              </label>
              <label className={labelClass}>
                Nombre
                <input
                  className={inputClass}
                  value={editForm.name}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, name: event.target.value }))
                  }
                />
              </label>
              <label className={labelClass}>
                Salón
                <input
                  className={inputClass}
                  value={editForm.classroom}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, classroom: event.target.value }))
                  }
                />
              </label>
              <label className={labelClass}>
                Cupo máximo
                <input
                  className={inputClass}
                  type="number"
                  min={1}
                  max={500}
                  value={editForm.maxCapacity}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, maxCapacity: event.target.value }))
                  }
                  required
                />
              </label>
              <label className={labelClass}>
                Docente
                <select
                  className={inputClass}
                  value={editForm.educatorId}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, educatorId: event.target.value }))
                  }
                >
                  <option value="">Sin asignar</option>
                  {options?.educators.map((educator) => (
                    <option key={educator.id} value={educator.id}>
                      {educator.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                Estado
                <select
                  className={inputClass}
                  value={editForm.status}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, status: event.target.value }))
                  }
                >
                  {GROUP_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {GROUP_STATUS_LABEL[status]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {slotEditor(editSlots, setEditSlots, 'Horarios del grupo')}
            <div className="flex gap-2">
              <button type="submit" className={primaryButtonClass} disabled={busy}>
                Guardar cambios
              </button>
              <button type="button" className={buttonClass} onClick={() => setEditing(null)}>
                Cancelar
              </button>
            </div>
          </form>
        )}

        <form className="mt-8 space-y-4 border-t border-stone-200 pt-6" onSubmit={createGroup}>
          <h3 className="text-lg font-bold">Crear grupo</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className={labelClass}>
              Programa
              <select
                className={inputClass}
                value={groupForm.programId}
                onChange={(event) =>
                  setGroupForm((current) => ({ ...current, programId: event.target.value }))
                }
                required
              >
                <option value="">Selecciona un programa</option>
                {options?.programs.map((program) => (
                  <option key={program.id} value={program.id}>
                    {program.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Periodo
              <select
                className={inputClass}
                value={groupForm.periodId}
                onChange={(event) =>
                  setGroupForm((current) => ({ ...current, periodId: event.target.value }))
                }
                required
              >
                <option value="">Selecciona un periodo</option>
                {periods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Código
              <input
                className={inputClass}
                value={groupForm.code}
                onChange={(event) =>
                  setGroupForm((current) => ({ ...current, code: event.target.value }))
                }
                placeholder="G-01"
                required
              />
            </label>
            <label className={labelClass}>
              Cupo máximo
              <input
                className={inputClass}
                type="number"
                min={1}
                max={500}
                value={groupForm.maxCapacity}
                onChange={(event) =>
                  setGroupForm((current) => ({ ...current, maxCapacity: event.target.value }))
                }
                required
              />
            </label>
            <label className={labelClass}>
              Nombre
              <input
                className={inputClass}
                value={groupForm.name}
                onChange={(event) =>
                  setGroupForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="Grupo de la mañana"
              />
            </label>
            <label className={labelClass}>
              Salón
              <input
                className={inputClass}
                value={groupForm.classroom}
                onChange={(event) =>
                  setGroupForm((current) => ({ ...current, classroom: event.target.value }))
                }
              />
            </label>
            <label className={labelClass}>
              Docente
              <select
                className={inputClass}
                value={groupForm.educatorId}
                onChange={(event) =>
                  setGroupForm((current) => ({ ...current, educatorId: event.target.value }))
                }
              >
                <option value="">Sin asignar</option>
                {options?.educators.map((educator) => (
                  <option key={educator.id} value={educator.id}>
                    {educator.displayName}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Estado
              <select
                className={inputClass}
                value={groupForm.status}
                onChange={(event) =>
                  setGroupForm((current) => ({ ...current, status: event.target.value }))
                }
              >
                {GROUP_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {GROUP_STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {slotEditor(groupSlots, setGroupSlots, 'Horario inicial')}
          <button type="submit" className={primaryButtonClass} disabled={busy}>
            Crear grupo
          </button>
        </form>
      </div>
    </section>
  );
}
