/* Smoke test end-to-end de la plataforma Lucy Tejada.
 *
 * Requiere: `docker compose up -d`, migraciones, seed y `npm run dev` en ejecución.
 * Uso: `node scripts/smoke-e2e.cjs`.
 *
 * Recorre inscripción, credenciales por correo (Mailpit), MFA, consulta académica,
 * consentimientos, hábeas data, panel administrativo y panel docente. Al final restaura
 * las credenciales demo documentadas en el README.
 */
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
require(path.join(ROOT, 'node_modules/dotenv')).config({ path: path.join(ROOT, '.env'), quiet: true });
const { PrismaClient } = require(path.join(ROOT, 'node_modules/@prisma/client'));
const argon2 = require(path.join(ROOT, 'node_modules/argon2'));
const { authenticator } = require(path.join(ROOT, 'node_modules/otplib'));

const API = 'http://127.0.0.1:3001/api/v1';
const MAILPIT = 'http://127.0.0.1:8025';

const prisma = new PrismaClient();
let cookies = {};
const results = [];

function cookieHeader() {
  return Object.entries(cookies)
    .map(([key, value]) => `${key}=${value}`)
    .join('; ');
}

async function api(pathname, { method = 'GET', body } = {}) {
  const response = await fetch(`${API}${pathname}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(cookieHeader() ? { cookie: cookieHeader() } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  for (const header of response.headers.getSetCookie?.() ?? []) {
    const pair = header.split(';')[0];
    const index = pair.indexOf('=');
    if (index > 0) cookies[pair.slice(0, index)] = pair.slice(index + 1);
  }

  const text = await response.text();
  let parsed = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    /* keep text */
  }
  return { status: response.status, body: parsed };
}

function check(name, condition, detail) {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'} · ${name}${condition ? '' : ` → ${JSON.stringify(detail)}`}`);
}

async function resetPrivilegedUser(email, password) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`Usuario semilla no encontrado: ${email}`);
  await prisma.authSession.deleteMany({ where: { userId: user.id } });
  await prisma.mfaRecoveryCode.deleteMany({ where: { userId: user.id } });
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await argon2.hash(password),
      mustChangePassword: true,
      mfaEnabled: false,
      mfaSecretEncrypted: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
      status: 'ACTIVE',
    },
  });
}

async function loginAndHarden(email, temporaryPassword, newPassword) {
  cookies = {};
  const login = await api('/auth/login', {
    method: 'POST',
    body: { email, password: temporaryPassword },
  });
  check(`login ${email}`, login.status === 200, login);

  if (login.body.status === 'PASSWORD_CHANGE_REQUIRED') {
    const changed = await api('/auth/change-password', {
      method: 'POST',
      body: {
        currentPassword: temporaryPassword,
        newPassword,
        confirmPassword: newPassword,
      },
    });
    check(`cambio de contraseña ${email}`, changed.status === 200, changed);
  } else if (login.body.status === 'MFA_REQUIRED') {
    throw new Error('La cuenta ya tenía MFA activo; el script requiere un estado limpio.');
  }

  const me = await api('/auth/me');
  check(`me sin cambio pendiente ${email}`, me.status === 200 && me.body.mustChangePassword === false, me);

  if (!me.body.mfaEnabled) {
    const setup = await api('/auth/mfa/setup', { method: 'POST' });
    check(`mfa setup ${email}`, setup.status === 200 && Boolean(setup.body.secret), setup);
    const code = authenticator.generate(setup.body.secret);
    const enabled = await api('/auth/mfa/enable', { method: 'POST', body: { code } });
    check(`mfa enable ${email}`, enabled.status === 200, enabled);
  }

  const me2 = await api('/auth/me');
  check(`me con MFA ${email}`, me2.status === 200 && me2.body.mfaEnabled === true, me2);
  return me2.body;
}

async function mailpitMessages() {
  const response = await fetch(`${MAILPIT}/api/v1/messages?limit=100`);
  if (!response.ok) return [];
  const body = await response.json();
  return body.messages ?? [];
}

async function waitForEmail(recipient, predicate = () => true, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const messages = await mailpitMessages();
    const match = messages.find((message) => {
      const to = (message.To ?? []).map((entry) => entry.Address).join(',');
      return to.includes(recipient) && predicate(message);
    });
    if (match) {
      const detailResponse = await fetch(`${MAILPIT}/api/v1/message/${match.ID}`);
      const detail = await detailResponse.json();
      return { summary: match, detail };
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return null;
}

function unique(prefix) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

async function main() {
  const health = await api('/health');
  check('health', health.status === 200, health);

  const programs = await api('/public/programs');
  check('catálogo de programas', programs.status === 200 && programs.body.length > 0, programs);
  const program = programs.body[0];

  const groups = await api(`/public/programs/${program.id}/groups`);
  check('grupos públicos con cupo', groups.status === 200 && groups.body.length > 0, groups);
  const group = groups.body[0];

  const stamp = unique('e2e');
  const studentEmail = `${stamp}@example.test`;
  const studentDoc = `9${Date.now().toString().slice(-9)}`;
  const enrollmentKey = crypto.randomUUID();
  const enrollment = await api('/public/enrollments', {
    method: 'POST',
    body: {
      idempotencyKey: enrollmentKey,
      student: {
        documentType: 'CC',
        documentNumber: studentDoc,
        firstName: 'Estudiante',
        middleName: null,
        lastName: 'Verificación',
        secondLastName: null,
        birthDate: '1995-04-12',
        gender: 'PREFER_NOT_TO_SAY',
        email: studentEmail,
        phone: '3001234567',
        address: 'Calle 1 # 2-3',
        neighborhood: 'Centro',
        city: 'Pereira',
        department: 'Risaralda',
        country: 'Colombia',
      },
      guardian: null,
      programId: program.id,
      periodId: group.periodId,
      groupId: group.id,
      consents: {
        privacyNoticeVersion: '2026-11',
        termsVersion: '2026-11',
        dataProcessingAccepted: true,
        guardianAuthorizationAccepted: false,
      },
    },
  });
  check(
    'inscripción pública',
    enrollment.status === 201 && ['MATRICULADO', 'PREINSCRITO'].includes(enrollment.body.status),
    enrollment,
  );

  const idempotent = await api('/public/enrollments', {
    method: 'POST',
    body: {
      idempotencyKey: enrollmentKey,
      student: {
        documentType: 'CC',
        documentNumber: studentDoc,
        firstName: 'Estudiante',
        middleName: null,
        lastName: 'Verificación',
        secondLastName: null,
        birthDate: '1995-04-12',
        gender: 'PREFER_NOT_TO_SAY',
        email: studentEmail,
        phone: '3001234567',
        address: 'Calle 1 # 2-3',
        neighborhood: 'Centro',
        city: 'Pereira',
        department: 'Risaralda',
        country: 'Colombia',
      },
      guardian: null,
      programId: program.id,
      periodId: group.periodId,
      groupId: group.id,
      consents: {
        privacyNoticeVersion: '2026-11',
        termsVersion: '2026-11',
        dataProcessingAccepted: true,
        guardianAuthorizationAccepted: false,
      },
    },
  });
  check('inscripción idempotente', idempotent.status === 201, idempotent);

  const dataRequest = await api('/public/data-requests', {
    method: 'POST',
    body: {
      type: 'ACCESS',
      description: 'Solicito conocer los datos personales que el centro conserva sobre mí.',
      requesterEmail: studentEmail,
      requesterDocumentNumber: studentDoc,
    },
  });
  check('radicación hábeas data', dataRequest.status === 201 && Boolean(dataRequest.body.id), dataRequest);

  const dataRequestLookup = await api(`/public/data-requests/${dataRequest.body.id}`);
  check('consulta hábeas data', dataRequestLookup.status === 200, dataRequestLookup);

  const credentialsEmail = await waitForEmail(studentEmail, (message) =>
    String(message.Subject ?? '').includes('Acceso'),
  );
  check('correo de credenciales enviado', Boolean(credentialsEmail), credentialsEmail);
  const text = credentialsEmail?.detail?.Text ?? '';
  const passwordMatch = text.match(/Contraseña temporal:\s*(\S+)/);
  check('contraseña temporal en el correo', Boolean(passwordMatch), text.slice(0, 300));

  if (passwordMatch) {
    const studentPassword = 'Estudiante2026!Segura';
    await loginAndHarden(studentEmail, passwordMatch[1], studentPassword);
    const academic = await api('/academic/me');
    check(
      'consulta académica del estudiante',
      academic.status === 200 && academic.body.students.length > 0,
      academic,
    );
    const consents = await api('/legal/consents');
    check('consentimientos del estudiante', consents.status === 200, consents);
    const accepted = await api('/legal/consents/accept', {
      method: 'POST',
      body: { types: ['PRIVACY_NOTICE', 'TERMS_OF_USE'] },
    });
    check(
      'aceptación de consentimientos vigentes',
      accepted.status === 200 && accepted.body.consents.privacyNoticeAccepted,
      accepted,
    );
  }

  const adminEmail = 'admin@lucytejada.local';
  await resetPrivilegedUser(adminEmail, 'LucyAdmin2026!');
  await loginAndHarden(adminEmail, 'LucyAdmin2026!', 'Admin2026!Segura');
const adminCookies = { ...cookies };

  const users = await api('/admin/users');
  check('admin usuarios', users.status === 200 && users.body.length >= 2, users);

  const audit = await api('/admin/audit?page=1&pageSize=10');
  check('admin auditoría', audit.status === 200 && audit.body.total > 0, audit);

  const occupancy = await api('/admin/reports/occupancy');
  check('reporte de ocupación', occupancy.status === 200 && occupancy.body.length > 0, occupancy);

  const attendanceReport = await api('/admin/reports/attendance');
  check('reporte de asistencia', attendanceReport.status === 200, attendanceReport);

  const occupancyCsv = await api('/admin/reports/occupancy/export');
  check(
    'exportación CSV de ocupación',
    occupancyCsv.status === 200 &&
      typeof occupancyCsv.body === 'string' &&
      occupancyCsv.body.startsWith('Programa,Grupo,Periodo,'),
    occupancyCsv.status,
  );

  const attendanceCsv = await api('/admin/reports/attendance/export');
  check(
    'exportación CSV de asistencia',
    attendanceCsv.status === 200 &&
      typeof attendanceCsv.body === 'string' &&
      attendanceCsv.body.startsWith('Programa,Grupo,Sesiones,'),
    attendanceCsv.status,
  );

  const exportAudit = await api('/admin/audit?eventType=report.exported&page=1&pageSize=10');
  check(
    'auditoría de exportación',
    exportAudit.status === 200 && exportAudit.body.total >= 2,
    exportAudit,
  );

  const outbox = await api('/admin/outbox');
  check('admin outbox', outbox.status === 200 && outbox.body.length > 0, outbox);
  const sentWithNotification = outbox.body.find((event) => event.notifications.length > 0);
  check(
    'notification_logs persistidos',
    Boolean(sentWithNotification),
    outbox.body.map((event) => ({ type: event.eventType, status: event.status })),
  );

  if (outbox.body[0]) {
    const retried = await api(`/admin/outbox/${outbox.body[0].id}/retry`, { method: 'POST' });
    check('reintento de outbox', retried.status === 200, retried);
  }

  const requests = await api('/admin/data-requests');
  check('admin hábeas data', requests.status === 200 && requests.body.length > 0, requests);
  const linked = requests.body.find((item) => item.id === dataRequest.body.id);
  check(
    'hábeas data conserva contacto del titular',
    Boolean(linked && linked.requesterEmail === studentEmail && linked.requesterDocumentNumber === studentDoc),
    linked,
  );
  const updatedRequest = await api(`/admin/data-requests/${dataRequest.body.id}`, {
    method: 'PATCH',
    body: { status: 'IN_REVIEW', resolution: 'En revisión por la administración.' },
  });
  check('actualización de hábeas data', updatedRequest.status === 200, updatedRequest);

  const newUserEmail = `${unique('usuario')}@example.test`;
  const createdUser = await api('/admin/users', {
    method: 'POST',
    body: {
      documentType: 'CC',
      documentNumber: `8${Date.now().toString().slice(-9)}`,
      firstName: 'Usuario',
      lastName: 'Creado',
      birthDate: '1990-01-01',
      gender: 'PREFER_NOT_TO_SAY',
      email: newUserEmail,
      phone: '3009998877',
      address: 'Carrera 9 # 8-7',
      neighborhood: 'Centro',
      roles: ['STUDENT'],
    },
  });
  check('creación de usuario desde admin', createdUser.status === 201, createdUser);
  const adminCredentials = await waitForEmail(newUserEmail, (message) =>
    String(message.Subject ?? '').includes('Acceso'),
  );
  check('credenciales del usuario creado', Boolean(adminCredentials), adminCredentials);

  // --- Estructura académica: programas, periodos, grupos y horarios ---
  const options = await api('/admin/catalog-options');
  check(
    'opciones de estructura',
    options.status === 200 &&
      options.body.programs.length > 0 &&
      options.body.periods.length > 0 &&
      options.body.educators.length > 0,
    options,
  );

  const structureProgram = await api('/admin/programs', {
    method: 'POST',
    body: {
      code: `E2E${Date.now().toString().slice(-6)}`,
      name: `Programa de verificación ${unique('prog')}`,
      description: 'Programa creado por la verificación e2e.',
      active: true,
    },
  });
  check('creación de programa', structureProgram.status === 201, structureProgram);

  const structurePeriod = await api('/admin/periods', {
    method: 'POST',
    body: {
      name: `E2E-${Date.now()}`,
      startDate: '2028-02-01',
      endDate: '2028-06-30',
      enrollmentStartAt: '2028-01-10T08:00:00.000Z',
      enrollmentEndAt: '2028-01-31T23:59:00.000Z',
    },
  });
  check('creación de periodo', structurePeriod.status === 201, structurePeriod);

  const existingGroups = await api('/admin/groups');
  const educatorId = options.body.educators[0].id;
  const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const toTime = (value) =>
    `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
  const busySlots = (Array.isArray(existingGroups.body) ? existingGroups.body : [])
    .filter(
      (item) =>
        item.educator?.id === educatorId &&
        !['CLOSED', 'CANCELLED'].includes(item.status) &&
        !['FINISHED', 'ARCHIVED'].includes(item.period?.status),
    )
    .flatMap((item) =>
      item.schedules.map((slot) => ({
        dayOfWeek: slot.dayOfWeek,
        start: toMinutes(slot.startTime),
        end: toMinutes(slot.endTime),
      })),
    );

  let freeSlot = null;
  for (let day = 1; day <= 5 && !freeSlot; day += 1) {
    for (let start = 8 * 60; start + 120 <= 20 * 60; start += 30) {
      const end = start + 120;
      const taken = busySlots.some(
        (slot) => slot.dayOfWeek === day && start < slot.end && slot.start < end,
      );
      if (!taken) {
        freeSlot = { dayOfWeek: day, startTime: toTime(start), endTime: toTime(end), room: 'Salón E2E' };
        break;
      }
    }
  }
  if (!freeSlot) {
    throw new Error('No hay un horario libre para el educador de verificación.');
  }

  let replacementSlot = null;
  for (let day = 1; day <= 5 && !replacementSlot; day += 1) {
    for (let start = 8 * 60; start + 120 <= 20 * 60; start += 30) {
      if (day === freeSlot.dayOfWeek && start === toMinutes(freeSlot.startTime)) continue;
      const end = start + 120;
      const taken = busySlots.some(
        (slot) => slot.dayOfWeek === day && start < slot.end && slot.start < end,
      );
      if (!taken) {
        replacementSlot = {
          dayOfWeek: day,
          startTime: toTime(start),
          endTime: toTime(end),
          room: null,
        };
        break;
      }
    }
  }
  if (!replacementSlot) {
    throw new Error('No hay un horario alterno para el grupo de verificación.');
  }

  const groupPayload = {
    programId: structureProgram.body.id,
    periodId: structurePeriod.body.id,
    code: 'G-01',
    name: 'Grupo de verificación',
    classroom: 'Salón E2E',
    maxCapacity: 2,
    status: 'OPEN',
    educatorId,
    schedules: [freeSlot],
  };

  const blockedGroup = await api('/admin/groups', { method: 'POST', body: groupPayload });
  check(
    'no abre grupo en periodo en borrador',
    blockedGroup.status === 409 && blockedGroup.body?.code === 'PERIOD_NOT_OPEN',
    blockedGroup,
  );

  const openedPeriod = await api(`/admin/periods/${structurePeriod.body.id}/status`, {
    method: 'POST',
    body: { status: 'ENROLLMENT_OPEN' },
  });
  check(
    'apertura de matrícula del periodo',
    openedPeriod.status === 200 && openedPeriod.body.status === 'ENROLLMENT_OPEN',
    openedPeriod,
  );

  const structureGroup = await api('/admin/groups', { method: 'POST', body: groupPayload });
  check(
    'creación de grupo con horario',
    structureGroup.status === 201 &&
      structureGroup.body.schedules.length === 1 &&
      structureGroup.body.schedules[0].startTime === freeSlot.startTime,
    structureGroup,
  );

  const conflictGroup = await api('/admin/groups', {
    method: 'POST',
    body: { ...groupPayload, code: 'G-02' },
  });
  check(
    'conflicto de horario del educador',
    conflictGroup.status === 409 && conflictGroup.body?.code === 'EDUCATOR_SCHEDULE_CONFLICT',
    conflictGroup,
  );

  const duplicateGroupCode = await api('/admin/groups', {
    method: 'POST',
    body: { ...groupPayload, code: groupPayload.code, educatorId: null, schedules: [] },
  });
  check(
    'código de grupo duplicado',
    duplicateGroupCode.status === 409 && duplicateGroupCode.body?.code === 'GROUP_CODE_TAKEN',
    duplicateGroupCode,
  );

  const invalidSchedule = await api('/admin/groups', {
    method: 'POST',
    body: {
      ...groupPayload,
      code: 'G-INV',
      educatorId: null,
      schedules: [{ dayOfWeek: 3, startTime: '10:00', endTime: '09:00', room: null }],
    },
  });
  check(
    'horario inválido rechazado',
    invalidSchedule.status === 422 && invalidSchedule.body?.code === 'INVALID_SCHEDULE',
    invalidSchedule,
  );

  const invalidPeriod = await api('/admin/periods', {
    method: 'POST',
    body: {
      name: `E2E-INV-${Date.now()}`,
      startDate: '2028-06-30',
      endDate: '2028-02-01',
      enrollmentStartAt: '2028-01-10T08:00:00.000Z',
      enrollmentEndAt: '2028-01-31T23:59:00.000Z',
    },
  });
  check(
    'rango de periodo inválido',
    invalidPeriod.status === 422 && invalidPeriod.body?.code === 'INVALID_PERIOD_RANGE',
    invalidPeriod,
  );

  const replacedSchedules = await api(`/admin/groups/${structureGroup.body.id}/schedules`, {
    method: 'PUT',
    body: {
      schedules: [
        {
          dayOfWeek: replacementSlot.dayOfWeek,
          startTime: replacementSlot.startTime,
          endTime: replacementSlot.endTime,
          room: null,
        },
      ],
    },
  });
  check(
    'reemplazo atómico de horarios',
    replacedSchedules.status === 200 &&
      replacedSchedules.body.schedules.length === 1 &&
      replacedSchedules.body.schedules[0].dayOfWeek === replacementSlot.dayOfWeek,
    replacedSchedules,
  );

  const publicProgramGroups = await api(`/public/programs/${structureProgram.body.id}/groups`);
  const publicStructureGroup = publicProgramGroups.body.find(
    (item) => item.id === structureGroup.body.id,
  );
  check(
    'grupo nuevo visible en el catálogo público',
    publicProgramGroups.status === 200 &&
      Boolean(publicStructureGroup) &&
      publicStructureGroup.availableSeats === 2,
    publicProgramGroups,
  );

  async function enrollIntoStructureGroup(suffix) {
    const documentNumber = `7${Date.now().toString().slice(-8)}${suffix}`;
    return api('/public/enrollments', {
      method: 'POST',
      body: {
        idempotencyKey: crypto.randomUUID(),
        student: {
          documentType: 'CC',
          documentNumber,
          firstName: 'Verificación',
          middleName: null,
          lastName: `Estructura ${suffix}`,
          secondLastName: null,
          birthDate: '1994-05-20',
          gender: 'PREFER_NOT_TO_SAY',
          email: `${unique(`estructura${suffix}`)}@example.test`,
          phone: '3005556677',
          address: 'Carrera 5 # 6-7',
          neighborhood: 'Centro',
          city: 'Pereira',
          department: 'Risaralda',
          country: 'Colombia',
        },
        guardian: null,
        programId: structureProgram.body.id,
        periodId: structurePeriod.body.id,
        groupId: structureGroup.body.id,
        consents: {
          privacyNoticeVersion: '2026-11',
          termsVersion: '2026-11',
          dataProcessingAccepted: true,
          guardianAuthorizationAccepted: false,
        },
      },
    });
  }

  const firstStructureEnrollment = await enrollIntoStructureGroup(1);
  const secondStructureEnrollment = await enrollIntoStructureGroup(2);
  check(
    'matrícula en el grupo nuevo',
    firstStructureEnrollment.status === 201 && secondStructureEnrollment.status === 201,
    [firstStructureEnrollment, secondStructureEnrollment],
  );

  const belowOccupancy = await api(`/admin/groups/${structureGroup.body.id}`, {
    method: 'PATCH',
    body: { maxCapacity: 1 },
  });
  check(
    'no reduce cupo por debajo de la ocupación',
    belowOccupancy.status === 409 && belowOccupancy.body?.code === 'CAPACITY_BELOW_OCCUPANCY',
    belowOccupancy,
  );

  const adminGroups = await api(`/admin/groups?periodId=${structurePeriod.body.id}`);
  const listedGroup = adminGroups.body.find((item) => item.id === structureGroup.body.id);
  check(
    'grupo administrable con ocupación',
    adminGroups.status === 200 && Boolean(listedGroup) && listedGroup.occupiedCount === 2,
    adminGroups,
  );

  const educatorEmail = 'educador.demo@lucytejada.local';
  await resetPrivilegedUser(educatorEmail, 'Educador2026!');
  await loginAndHarden(educatorEmail, 'Educador2026!', 'Educador2026!Segura');

  const educatorGroups = await api('/educator/groups');
  check('grupos del educador', educatorGroups.status === 200 && educatorGroups.body.length > 0, educatorGroups);
  const educatorGroup = educatorGroups.body[0];
  const detail = await api(`/educator/groups/${educatorGroup.id}`);
  check(
    'detalle del grupo',
    detail.status === 200 && detail.body.enrollments.length > 0,
    detail,
  );

  const session = await api(`/educator/groups/${educatorGroup.id}/sessions`, {
    method: 'POST',
    body: { date: '2026-12-05', startTime: '08:00', endTime: '10:00', topic: 'Verificación E2E' },
  });
  check('creación de sesión', session.status === 201, session);

  if (session.status === 201) {
    const roster = await api(`/educator/sessions/${session.body.id}`);
    check('lista de asistencia', roster.status === 200 && roster.body.roster.length > 0, roster);

    if (roster.status === 200 && roster.body.roster.length > 0) {
      const saved = await api(`/educator/sessions/${session.body.id}/attendance`, {
        method: 'POST',
        body: {
          records: roster.body.roster.map((entry, index) => ({
            enrollmentId: entry.enrollmentId,
            status: index === 0 ? 'PRESENT' : 'ABSENT',
            note: index === 0 ? null : 'Verificación E2E',
          })),
        },
      });
      check('registro de asistencia', saved.status === 200 && saved.body.saved > 0, saved);
    }
  }

  const summary = await api(`/educator/groups/${educatorGroup.id}/attendance`);
  check('resumen de asistencia', summary.status === 200, summary);

  if (detail.body.indicators.length > 0 && detail.body.levels.length > 0) {
    let evaluation = null;
    for (const enrollment of detail.body.enrollments) {
      for (const indicator of detail.body.indicators) {
        const attempt = await api('/educator/evaluations', {
          method: 'POST',
          body: {
            enrollmentId: enrollment.enrollmentId,
            indicatorId: indicator.id,
            scaleLevelId: detail.body.levels[detail.body.levels.length - 1].id,
            comment: 'Evaluación de verificación E2E',
          },
        });
        if (attempt.status === 201) {
          evaluation = attempt;
          break;
        }
        if (attempt.status !== 409) {
          check('creación de evaluación', false, attempt);
          break;
        }
      }
      if (evaluation) break;
    }
    check('creación de evaluación', Boolean(evaluation), evaluation);

    if (evaluation) {
      const published = await api('/educator/evaluations/publish', {
        method: 'POST',
        body: { evaluationIds: [evaluation.body.id] },
      });
      check('publicación de evaluación', published.status === 200 && published.body.published === 1, published);
    }
  } else {
    check('catálogo de evaluación del grupo', false, detail.body);
  }

  cookies = { ...adminCookies };
  const finalOutbox = await api('/admin/outbox');
  const failed = finalOutbox.body.filter((event) => event.status === 'DEAD');
  check('outbox sin eventos muertos', failed.length === 0, failed);

  // Dejar las cuentas demo como las documenta el README.
  await resetPrivilegedUser('admin@lucytejada.local', 'LucyAdmin2026!');
  await resetPrivilegedUser('educador.demo@lucytejada.local', 'Educador2026!');

  const failures = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failures.length}/${results.length} verificaciones exitosas`);
  if (failures.length > 0) {
    console.log('Fallos:', failures.map((failure) => failure.name));
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error('ERROR E2E', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
