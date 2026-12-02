export interface RenderedTemplate {
  subject: string;
  text: string;
  html: string;
}

function layout(title: string, body: string): string {
  return [
    '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1c1917">',
    '<h1 style="font-size:22px">Centro Cultural Lucy Tejada</h1>',
    `<h2 style="font-size:18px">${title}</h2>`,
    body,
    '<p style="margin-top:24px;font-size:12px;color:#78716c">Este mensaje fue enviado automáticamente. No respondas a este correo.</p>',
    '</div>',
  ].join('');
}

export function enrollmentConfirmed(input: {
  studentName?: string;
  programName?: string;
  groupCode?: string;
}): RenderedTemplate {
  const student = input.studentName ?? 'estudiante';
  const program = input.programName ?? 'el programa';
  const group = input.groupCode ?? 'el grupo asignado';
  return {
    subject: 'Matrícula confirmada — Centro Cultural Lucy Tejada',
    text: `Hola ${student}, tu matrícula en ${program} (grupo ${group}) fue confirmada.`,
    html: layout(
      'Matrícula confirmada',
      `<p>Hola <strong>${student}</strong>,</p><p>Tu matrícula en <strong>${program}</strong> (grupo <strong>${group}</strong>) fue confirmada.</p>`,
    ),
  };
}

export function enrollmentPreinscribed(input: {
  studentName?: string;
  programName?: string;
  groupCode?: string;
}): RenderedTemplate {
  const student = input.studentName ?? 'estudiante';
  const program = input.programName ?? 'el programa';
  return {
    subject: 'Inscripción recibida — Centro Cultural Lucy Tejada',
    text: `Hola ${student}, recibimos tu inscripción en ${program}. El centro confirmará la matrícula.`,
    html: layout(
      'Inscripción recibida',
      `<p>Hola <strong>${student}</strong>,</p><p>Recibimos tu inscripción en <strong>${program}</strong>. El centro confirmará la matrícula.</p>`,
    ),
  };
}

export function credentials(input: {
  displayName?: string;
  email: string;
  temporaryPassword: string;
}): RenderedTemplate {
  return {
    subject: 'Acceso a la Plataforma — Centro Cultural Lucy Tejada',
    text: [
      `Hola ${input.displayName ?? ''},`,
      '',
      'Se creó tu acceso a la plataforma.',
      `Correo: ${input.email}`,
      `Contraseña temporal: ${input.temporaryPassword}`,
      '',
      'Debes cambiarla en el primer ingreso.',
    ].join('\n'),
    html: layout(
      'Acceso a la plataforma',
      `<p>Hola <strong>${input.displayName ?? ''}</strong>,</p><p>Se creó tu acceso.</p><p>Correo: <strong>${input.email}</strong><br>Contraseña temporal: <strong>${input.temporaryPassword}</strong></p><p>Debes cambiarla en el primer ingreso.</p>`,
    ),
  };
}

export function passwordReset(input: {
  displayName?: string;
  token: string;
  expiresAt?: string;
}): RenderedTemplate {
  const baseUrl = process.env.WEB_PUBLIC_URL ?? 'http://localhost:3000';
  const url = `${baseUrl}/restablecer?token=${encodeURIComponent(input.token)}`;
  return {
    subject: 'Recuperar contraseña — Centro Cultural Lucy Tejada',
    text: `Hola ${input.displayName ?? ''}, usa este enlace para restablecer tu contraseña: ${url}`,
    html: layout(
      'Recuperar contraseña',
      `<p>Hola <strong>${input.displayName ?? ''}</strong>,</p><p>Usa este enlace para restablecer tu contraseña:</p><p><a href="${url}">${url}</a></p>`,
    ),
  };
}

export function dataRequestReceived(input: {
  requestId: string;
  type?: string;
  dueAt?: string;
}): RenderedTemplate {
  return {
    subject: 'Solicitud de datos recibida — Centro Cultural Lucy Tejada',
    text: [
      'Recibimos tu solicitud de datos personales.',
      `Radicado: ${input.requestId}`,
      `Tipo: ${input.type ?? 'solicitud'}`,
      input.dueAt ? `Fecha límite estimada: ${input.dueAt}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    html: layout(
      'Solicitud recibida',
      `<p>Recibimos tu solicitud de datos personales.</p><p>Radicado: <strong>${input.requestId}</strong><br>Tipo: ${input.type ?? 'solicitud'}${input.dueAt ? `<br>Fecha límite estimada: ${input.dueAt}` : ''}</p>`,
    ),
  };
}
