'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api';

interface Program {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

interface Group {
  id: string;
  programId: string;
  periodId: string;
  code: string;
  name: string | null;
  classroom: string | null;
  maxCapacity: number;
  availableSeats: number;
  schedule: Array<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    room: string | null;
  }>;
}

interface EnrollmentResponse {
  id: string;
  status: 'PREINSCRITO' | 'MATRICULADO';
  message: string;
}

function calculateAge(birthDate: string): number | null {
  if (!birthDate) return null;
  const date = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  const monthDiff = today.getMonth() - date.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < date.getDate())) {
    age -= 1;
  }
  return age;
}

const inputClass =
  'mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-200';

const labelClass = 'text-sm font-semibold text-stone-800';

export function EnrollmentForm() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedProgram, setSelectedProgram] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [loadingPrograms, setLoadingPrograms] = useState(true);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null,
  );

  const age = calculateAge(birthDate);
  const isMinor = age !== null && age < 18;

  useEffect(() => {
    let active = true;
    apiFetch<Program[]>('/api/v1/public/programs')
      .then((data) => {
        if (active) setPrograms(data);
      })
      .catch(() => {
        if (active) {
          setMessage({
            type: 'info',
            text: 'La API aún no está conectada. El formulario quedará operativo cuando se implemente la Fase 2 (matrícula).',
          });
        }
      })
      .finally(() => {
        if (active) setLoadingPrograms(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedProgram) {
      setGroups([]);
      setSelectedGroup('');
      return;
    }

    let active = true;
    setLoadingGroups(true);
    apiFetch<Group[]>(`/api/v1/public/programs/${selectedProgram}/groups`)
      .then((data) => {
        if (!active) return;
        setGroups(data);
        setSelectedGroup(data[0]?.id ?? '');
      })
      .catch(() => {
        if (active) setGroups([]);
      })
      .finally(() => {
        if (active) setLoadingGroups(false);
      });

    return () => {
      active = false;
    };
  }, [selectedProgram]);

  const selectedGroupData = useMemo(
    () => groups.find((group) => group.id === selectedGroup) ?? null,
    [groups, selectedGroup],
  );

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    if (!selectedProgram || !selectedGroup || !selectedGroupData) {
      setMessage({ type: 'error', text: 'Selecciona un programa y un grupo con cupo disponible.' });
      return;
    }

    if (isMinor && form.get('guardianAuthorizationAccepted') !== 'on') {
      setMessage({
        type: 'error',
        text: 'Para estudiantes menores de edad se requiere la autorización del acudiente.',
      });
      return;
    }

    const value = (name: string) => String(form.get(name) ?? '').trim();
    const nullable = (name: string) => value(name) || null;

    const payload = {
      idempotencyKey: crypto.randomUUID(),
      student: {
        documentType: value('student.documentType'),
        documentNumber: value('student.documentNumber'),
        firstName: value('student.firstName'),
        middleName: nullable('student.middleName'),
        lastName: value('student.lastName'),
        secondLastName: nullable('student.secondLastName'),
        birthDate: value('student.birthDate'),
        gender: value('student.gender'),
        email: value('student.email'),
        phone: value('student.phone'),
        address: value('student.address'),
        neighborhood: value('student.neighborhood'),
        city: value('student.city') || 'Pereira',
        department: value('student.department') || 'Risaralda',
        country: value('student.country') || 'Colombia',
      },
      guardian: isMinor
        ? {
            documentType: value('guardian.documentType'),
            documentNumber: value('guardian.documentNumber'),
            firstName: value('guardian.firstName'),
            lastName: value('guardian.lastName'),
            birthDate: value('guardian.birthDate'),
            email: value('guardian.email'),
            phone: value('guardian.phone'),
            relationship: value('guardian.relationship'),
          }
        : null,
      programId: selectedProgram,
      periodId: selectedGroupData.periodId,
      groupId: selectedGroup,
      consents: {
        privacyNoticeVersion: '2026-11',
        termsVersion: '2026-11',
        dataProcessingAccepted: form.get('dataProcessingAccepted') === 'on',
        guardianAuthorizationAccepted: form.get('guardianAuthorizationAccepted') === 'on',
      },
    };

    setSubmitting(true);
    try {
      const response = await apiFetch<EnrollmentResponse>('/api/v1/public/enrollments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setMessage({ type: 'success', text: response.message });
      formElement.reset();
      setBirthDate('');
      setSelectedProgram('');
      setSelectedGroup('');
      setGroups([]);
    } catch (error) {
      if (error instanceof ApiError) {
        setMessage({ type: 'error', text: error.message });
      } else {
        setMessage({
          type: 'error',
          text: 'No fue posible completar la inscripción. Intenta de nuevo o contacta al centro.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="space-y-8" onSubmit={handleSubmit} noValidate>
      {message && (
        <div
          role="status"
          className={`rounded-lg border p-4 text-sm ${
            message.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-900'
              : message.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {message.text}
        </div>
      )}

      <fieldset className="space-y-4">
        <legend className="text-lg font-bold">1. Datos del estudiante</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Tipo de documento
            <select className={inputClass} name="student.documentType" required defaultValue="TI">
              <option value="TI">Tarjeta de identidad</option>
              <option value="CC">Cédula de ciudadanía</option>
              <option value="CE">Cédula de extranjería</option>
              <option value="PA">Pasaporte</option>
              <option value="RC">Registro civil</option>
            </select>
          </label>
          <label className={labelClass}>
            Número de documento
            <input className={inputClass} name="student.documentNumber" required autoComplete="off" />
          </label>
          <label className={labelClass}>
            Primer nombre
            <input className={inputClass} name="student.firstName" required autoComplete="given-name" />
          </label>
          <label className={labelClass}>
            Segundo nombre (opcional)
            <input className={inputClass} name="student.middleName" autoComplete="additional-name" />
          </label>
          <label className={labelClass}>
            Primer apellido
            <input className={inputClass} name="student.lastName" required autoComplete="family-name" />
          </label>
          <label className={labelClass}>
            Segundo apellido (opcional)
            <input className={inputClass} name="student.secondLastName" />
          </label>
          <label className={labelClass}>
            Fecha de nacimiento
            <input
              className={inputClass}
              type="date"
              name="student.birthDate"
              required
              value={birthDate}
              onChange={(event) => setBirthDate(event.target.value)}
            />
          </label>
          <label className={labelClass}>
            Género
            <select className={inputClass} name="student.gender" required defaultValue="PREFER_NOT_TO_SAY">
              <option value="FEMALE">Femenino</option>
              <option value="MALE">Masculino</option>
              <option value="NON_BINARY">No binario</option>
              <option value="PREFER_NOT_TO_SAY">Prefiero no responder</option>
              <option value="OTHER">Otro</option>
            </select>
          </label>
          <label className={labelClass}>
            Correo electrónico
            <input className={inputClass} type="email" name="student.email" required autoComplete="email" />
          </label>
          <label className={labelClass}>
            Teléfono
            <input className={inputClass} type="tel" name="student.phone" required autoComplete="tel" />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            Dirección de residencia
            <input className={inputClass} name="student.address" required autoComplete="street-address" />
          </label>
          <label className={labelClass}>
            Barrio o zona
            <input className={inputClass} name="student.neighborhood" required />
          </label>
          <label className={labelClass}>
            Ciudad
            <input className={inputClass} name="student.city" defaultValue="Pereira" required />
          </label>
          <label className={labelClass}>
            Departamento
            <input className={inputClass} name="student.department" defaultValue="Risaralda" required />
          </label>
          <label className={labelClass}>
            País
            <input className={inputClass} name="student.country" defaultValue="Colombia" required />
          </label>
        </div>
      </fieldset>

      {isMinor && (
        <fieldset className="space-y-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <legend className="px-2 text-lg font-bold">2. Datos del acudiente</legend>
          <p className="text-sm text-amber-900">
            El estudiante es menor de edad. El acudiente o representante legal gestiona la cuenta y
            recibe las credenciales de acceso.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Tipo de documento
              <select className={inputClass} name="guardian.documentType" required defaultValue="CC">
                <option value="CC">Cédula de ciudadanía</option>
                <option value="CE">Cédula de extranjería</option>
                <option value="PA">Pasaporte</option>
              </select>
            </label>
            <label className={labelClass}>
              Número de documento
              <input className={inputClass} name="guardian.documentNumber" required />
            </label>
            <label className={labelClass}>
              Nombres
              <input className={inputClass} name="guardian.firstName" required />
            </label>
            <label className={labelClass}>
              Apellidos
              <input className={inputClass} name="guardian.lastName" required />
            </label>
            <label className={labelClass}>
              Fecha de nacimiento
              <input className={inputClass} type="date" name="guardian.birthDate" required />
            </label>
            <label className={labelClass}>
              Parentesco
              <select className={inputClass} name="guardian.relationship" required defaultValue="MOTHER">
                <option value="MOTHER">Madre</option>
                <option value="FATHER">Padre</option>
                <option value="LEGAL_REPRESENTATIVE">Representante legal</option>
                <option value="GRANDPARENT">Abuelo/a</option>
                <option value="SIBLING">Hermano/a</option>
                <option value="OTHER">Otro</option>
              </select>
            </label>
            <label className={labelClass}>
              Correo electrónico
              <input className={inputClass} type="email" name="guardian.email" required />
            </label>
            <label className={labelClass}>
              Teléfono
              <input className={inputClass} type="tel" name="guardian.phone" required />
            </label>
          </div>
        </fieldset>
      )}

      <fieldset className="space-y-4">
        <legend className="text-lg font-bold">{isMinor ? '3' : '2'}. Programa y grupo</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Programa formativo
            <select
              className={inputClass}
              required
              value={selectedProgram}
              onChange={(event) => setSelectedProgram(event.target.value)}
              disabled={loadingPrograms}
            >
              <option value="">
                {loadingPrograms ? 'Cargando programas…' : 'Selecciona un programa'}
              </option>
              {programs.map((program) => (
                <option key={program.id} value={program.id}>
                  {program.name}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Grupo
            <select
              className={inputClass}
              required
              value={selectedGroup}
              onChange={(event) => setSelectedGroup(event.target.value)}
              disabled={!selectedProgram || loadingGroups}
            >
              <option value="">
                {loadingGroups ? 'Cargando grupos…' : 'Selecciona un grupo'}
              </option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.code} · {group.availableSeats} cupos disponibles
                </option>
              ))}
            </select>
          </label>
        </div>
        {selectedGroupData && (
          <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700">
            <p>
              <strong>Salón:</strong> {selectedGroupData.classroom ?? 'Por asignar'}
            </p>
            <p>
              <strong>Horario:</strong>{' '}
              {selectedGroupData.schedule.length === 0
                ? 'Por asignar'
                : selectedGroupData.schedule
                    .map(
                      (item) =>
                        `${['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][item.dayOfWeek - 1]} ${item.startTime}–${item.endTime}`,
                    )
                    .join(', ')}
            </p>
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-bold">{isMinor ? '4' : '3'}. Autorizaciones</legend>
        <label className="flex gap-3 text-sm">
          <input type="checkbox" name="dataProcessingAccepted" required className="mt-1" />
          <span>
            Acepto el tratamiento de mis datos personales conforme al{' '}
            <a className="underline" href="/privacidad" target="_blank" rel="noreferrer">
              aviso de privacidad
            </a>{' '}
            y a los{' '}
            <a className="underline" href="/terminos" target="_blank" rel="noreferrer">
              términos de uso
            </a>
            .
          </span>
        </label>
        {isMinor && (
          <label className="flex gap-3 text-sm">
            <input type="checkbox" name="guardianAuthorizationAccepted" required className="mt-1" />
            <span>
              Como acudiente o representante legal, autorizo expresamente el tratamiento de los
              datos del menor y asumo la gestión de la cuenta.
            </span>
          </label>
        )}
      </fieldset>

      <div className="flex flex-col gap-3 border-t border-stone-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-stone-600">
          La matrícula queda sujeta a disponibilidad de cupos y a validación del centro.
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-lucy-accent px-6 py-3 font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Enviando…' : 'Enviar inscripción'}
        </button>
      </div>
    </form>
  );
}
