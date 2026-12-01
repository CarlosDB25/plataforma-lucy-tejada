import { PrismaClient, RoleCode } from '@prisma/client';
import argon2 from 'argon2';
import dotenv from 'dotenv';

// Permite ejecutar el seed desde apps/api o desde la raíz del monorepo.
dotenv.config({ path: ['../../.env', '.env'] });

const prisma = new PrismaClient();

const PROGRAMS = [
  ['ARTES_VISUALES', 'Laboratorio de Artes Visuales'],
  ['DANZA', 'Danza'],
  ['TEATRO', 'Teatro'],
  ['CUERDAS_PULSADAS', 'Cuerdas Pulsadas'],
  ['CUERDAS_SINFONICAS', 'Cuerdas Sinfónicas'],
  ['BANDA_MARCIAL', 'Banda Músico Marcial'],
  ['COROS', 'Coros'],
] as const;

const PERMISSIONS = [
  ['users:manage', 'Crear, editar y desactivar usuarios'],
  ['programs:manage', 'Administrar programas formativos'],
  ['periods:manage', 'Administrar periodos académicos'],
  ['groups:manage', 'Administrar grupos, horarios y cupos'],
  ['enrollments:manage', 'Consultar, confirmar y retirar matrículas'],
  ['attendance:write', 'Registrar y editar asistencia'],
  ['evaluations:write', 'Registrar y publicar evaluaciones cualitativas'],
  ['audit:read', 'Consultar la auditoría'],
  ['reports:read', 'Consultar reportes operativos'],
  ['consents:manage', 'Gestionar consentimientos y autorizaciones'],
  ['data_requests:manage', 'Gestionar solicitudes de hábeas data'],
  ['notifications:manage', 'Reintentar envíos de correo'],
] as const;

const INDICATORS = [
  ['PARTICIPACION', 'Participación'],
  ['TECNICA', 'Técnica'],
  ['CREATIVIDAD', 'Creatividad'],
  ['DISCIPLINA', 'Disciplina'],
  ['PROGRESO', 'Progreso'],
] as const;

function time(value: string): Date {
  return new Date(`1970-01-01T${value}:00.000Z`);
}

async function main(): Promise<void> {
  // Permisos
  for (const [code, description] of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code },
      update: { description },
      create: { code, description },
    });
  }

  // Roles
  const roles = await Promise.all(
    [
      [RoleCode.ADMIN, 'Administrativo'],
      [RoleCode.EDUCATOR, 'Educador'],
      [RoleCode.STUDENT, 'Estudiante'],
      [RoleCode.GUARDIAN, 'Acudiente'],
    ].map(([code, name]) =>
      prisma.role.upsert({
        where: { code: code as RoleCode },
        update: { name: name as string },
        create: { code: code as RoleCode, name: name as string },
      }),
    ),
  );

  const roleByCode = new Map(roles.map((role) => [role.code, role]));
  const permissionByCode = new Map(
    (await prisma.permission.findMany()).map((permission) => [permission.code, permission]),
  );

  const adminRole = roleByCode.get(RoleCode.ADMIN)!;
  const educatorRole = roleByCode.get(RoleCode.EDUCATOR)!;

  for (const permission of permissionByCode.values()) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: adminRole.id,
          permissionId: permission.id,
        },
      },
      update: {},
      create: { roleId: adminRole.id, permissionId: permission.id },
    });
  }

  for (const code of ['attendance:write', 'evaluations:write', 'reports:read']) {
    const permission = permissionByCode.get(code);
    if (!permission) continue;
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: educatorRole.id,
          permissionId: permission.id,
        },
      },
      update: {},
      create: { roleId: educatorRole.id, permissionId: permission.id },
    });
  }

  // Administrador inicial
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'LucyAdmin2026!';
  const adminPerson = await prisma.person.upsert({
    where: { documentNumber: '1000000000' },
    update: {},
    create: {
      documentType: 'CC',
      documentNumber: '1000000000',
      firstName: 'Administración',
      lastName: 'Lucy Tejada',
      birthDate: new Date('1980-01-01'),
      gender: 'PREFER_NOT_TO_SAY',
      email: process.env.SEED_ADMIN_EMAIL ?? 'admin@lucytejada.local',
      phone: '3000000000',
      address: 'Sede principal',
      neighborhood: 'Centro',
      city: 'Pereira',
      department: 'Risaralda',
      country: 'Colombia',
    },
  });

  const adminUser = await prisma.user.upsert({
    where: { personId: adminPerson.id },
    update: {},
    create: {
      personId: adminPerson.id,
      email: process.env.SEED_ADMIN_EMAIL ?? 'admin@lucytejada.local',
      passwordHash: await argon2.hash(adminPassword, { type: argon2.argon2id }),
      mustChangePassword: true,
      status: 'ACTIVE',
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUser.id, roleId: adminRole.id } },
    update: {},
    create: { userId: adminUser.id, roleId: adminRole.id },
  });

  // Programas
  for (const [code, name] of PROGRAMS) {
    await prisma.program.upsert({
      where: { code },
      update: { name },
      create: { code, name },
    });
  }

  const programs = await prisma.program.findMany();
  const programByCode = new Map(programs.map((program) => [program.code, program]));

  // Periodo demo
  const period = await prisma.period.upsert({
    where: { name: '2027-1' },
    update: {},
    create: {
      name: '2027-1',
      startDate: new Date('2027-02-01'),
      endDate: new Date('2027-06-30'),
      enrollmentStartAt: new Date('2026-11-01T00:00:00.000Z'),
      enrollmentEndAt: new Date('2027-01-31T23:59:59.000Z'),
      status: 'ENROLLMENT_OPEN',
    },
  });

  // Educador demo
  const educatorPerson = await prisma.person.upsert({
    where: { documentNumber: '2000000000' },
    update: {},
    create: {
      documentType: 'CC',
      documentNumber: '2000000000',
      firstName: 'Educador',
      lastName: 'Demo',
      birthDate: new Date('1985-05-10'),
      gender: 'PREFER_NOT_TO_SAY',
      email: 'educador.demo@lucytejada.local',
      phone: '3000000001',
      address: 'Sede principal',
      neighborhood: 'Centro',
      city: 'Pereira',
      department: 'Risaralda',
      country: 'Colombia',
    },
  });

  const educatorUser = await prisma.user.upsert({
    where: { personId: educatorPerson.id },
    update: {},
    create: {
      personId: educatorPerson.id,
      email: 'educador.demo@lucytejada.local',
      passwordHash: await argon2.hash('Educador2026!', { type: argon2.argon2id }),
      mustChangePassword: true,
      status: 'ACTIVE',
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: educatorUser.id, roleId: educatorRole.id } },
    update: {},
    create: { userId: educatorUser.id, roleId: educatorRole.id },
  });

  const educator = await prisma.educator.upsert({
    where: { personId: educatorPerson.id },
    update: {},
    create: {
      personId: educatorPerson.id,
      employeeCode: 'EDU-001',
      status: 'ACTIVE',
    },
  });

  // Grupos demo: uno por programa
  for (const [code] of PROGRAMS) {
    const program = programByCode.get(code);
    if (!program) continue;

    const group = await prisma.group.upsert({
      where: {
        programId_periodId_code: {
          programId: program.id,
          periodId: period.id,
          code: 'G-01',
        },
      },
      update: {},
      create: {
        programId: program.id,
        periodId: period.id,
        code: 'G-01',
        name: `Grupo 01 — ${program.name}`,
        educatorId: educator.id,
        classroom: 'Salón 1',
        maxCapacity: 20,
        occupiedCount: 0,
        status: 'OPEN',
      },
    });

    const existingSchedule = await prisma.groupSchedule.findFirst({
      where: { groupId: group.id },
    });
    if (!existingSchedule) {
      await prisma.groupSchedule.create({
        data: {
          groupId: group.id,
          dayOfWeek: 6,
          startTime: time('08:00'),
          endTime: time('10:00'),
          room: 'Salón 1',
        },
      });
    }
  }

  // Escala cualitativa y niveles
  const scale = await prisma.evaluationScale.upsert({
    where: { name_version: { name: 'CUALITATIVA_2027', version: 1 } },
    update: {},
    create: {
      name: 'CUALITATIVA_2027',
      version: 1,
      description: 'Escala cualitativa ordinal de 4 niveles para el periodo 2027-1',
      active: true,
    },
  });

  const levels = [
    ['BAJO_RENDIMIENTO', 'Bajo rendimiento', 1],
    ['EN_PROCESO', 'En proceso', 2],
    ['ADECUADO', 'Adecuado', 3],
    ['DESTACADO', 'Destacado', 4],
  ] as const;

  for (const [code, label, order] of levels) {
    await prisma.evaluationScaleLevel.upsert({
      where: { scaleId_code: { scaleId: scale.id, code } },
      update: { label, order },
      create: { scaleId: scale.id, code, label, order },
    });
  }

  // Indicadores por programa
  for (const program of programs) {
    for (const [code, name] of INDICATORS) {
      await prisma.evaluationIndicator.upsert({
        where: {
          programId_code_version: {
            programId: program.id,
            code,
            version: 1,
          },
        },
        update: { name, scaleId: scale.id, active: true },
        create: {
          programId: program.id,
          scaleId: scale.id,
          code,
          name,
          version: 1,
          active: true,
        },
      });
    }
  }

  console.log('Seed completado.');
  console.log('Admin:', process.env.SEED_ADMIN_EMAIL ?? 'admin@lucytejada.local');
  console.log('Password temporal:', adminPassword);
  console.log('Educador:', 'educador.demo@lucytejada.local / Educador2026!');
  console.log('Periodo:', period.name, '(matrícula abierta)');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
