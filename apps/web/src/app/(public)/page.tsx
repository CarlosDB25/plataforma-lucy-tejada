import Link from 'next/link';

const programs = [
  { name: 'Laboratorio de Artes Visuales', area: 'Artes plásticas' },
  { name: 'Danza', area: 'Movimiento' },
  { name: 'Teatro', area: 'Escena' },
  { name: 'Cuerdas Pulsadas', area: 'Música' },
  { name: 'Cuerdas Sinfónicas', area: 'Música' },
  { name: 'Banda Músico Marcial', area: 'Música' },
  { name: 'Coros', area: 'Música' },
];

export default function HomePage() {
  return (
    <main id="contenido">
      <header className="border-b border-stone-200 bg-white/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/" className="flex items-center gap-3" aria-label="Inicio">
            <span className="grid size-10 place-items-center rounded-full bg-lucy-accent text-sm font-bold text-white">
              LT
            </span>
            <span>
              <span className="block text-sm font-semibold tracking-wide text-stone-500">
                Centro Cultural
              </span>
              <span className="block text-lg font-bold leading-tight">Lucy Tejada</span>
            </span>
          </Link>
          <nav aria-label="Navegación principal" className="flex flex-wrap items-center gap-3 text-sm">
            <Link className="rounded-md px-3 py-2 hover:bg-stone-100" href="#programas">
              Programas
            </Link>
            <Link className="rounded-md px-3 py-2 hover:bg-stone-100" href="/inscripcion">
              Inscripción
            </Link>
            <Link className="rounded-md px-3 py-2 hover:bg-stone-100" href="/login">
              Ingresar
            </Link>
            <Link
              className="rounded-md bg-lucy-ink px-4 py-2 font-semibold text-white hover:bg-stone-700"
              href="/inscripcion"
            >
              Inscribirme
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <div>
          <p className="mb-3 inline-flex rounded-full bg-lucy-accent-soft px-3 py-1 text-sm font-semibold text-amber-900">
            Pereira, Risaralda · Formación artística
          </p>
          <h1 className="max-w-2xl text-4xl font-black tracking-tight sm:text-5xl">
            La gestión del centro, en un solo lugar.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-stone-700">
            Inscríbete en nuestros programas, consulta tu matrícula, revisa horarios y sigue tu
            proceso formativo. Educadores y equipo administrativo gestionan asistencia, evaluaciones
            y cupos desde la misma plataforma.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              className="rounded-lg bg-lucy-accent px-5 py-3 font-semibold text-white hover:bg-amber-800"
              href="/inscripcion"
            >
              Iniciar inscripción
            </Link>
            <Link
              className="rounded-lg border border-stone-300 bg-white px-5 py-3 font-semibold hover:bg-stone-50"
              href="/login"
            >
              Ya tengo cuenta
            </Link>
          </div>
          <p className="mt-4 text-sm text-stone-600">
            Si el estudiante es menor de edad, la inscripción y la cuenta deben gestionarse con su
            acudiente legal.
          </p>
        </div>

        <aside className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold">Estado del MVP</h2>
          <p className="mt-2 text-sm text-stone-600">
            Esta es la base del Release 1.0. La plataforma se implementa por fases; las pantallas
            marcadas como pendientes se habilitan en las siguientes entregas.
          </p>
          <ul className="mt-4 space-y-3 text-sm">
            {[
              ['Estructura y documentación', 'Lista'],
              ['Reglas de matrícula, asistencia y evaluación', 'Listas y probadas'],
              ['API y base de datos', 'En implementación'],
              ['Autenticación y auditoría', 'Siguiente fase'],
              ['Panel administrativo completo', 'Pendiente'],
            ].map(([label, state]) => (
              <li key={label} className="flex items-center justify-between gap-3">
                <span>{label}</span>
                <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700">
                  {state}
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </section>

      <section id="programas" className="border-y border-stone-200 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-3xl font-bold">Programas formativos</h2>
              <p className="mt-2 text-stone-600">
                Siete programas oficiales. La plataforma permite incorporar nuevos programas sin
                rediseñar el sistema.
              </p>
            </div>
            <Link className="text-sm font-semibold text-amber-800 underline" href="/inscripcion">
              Ver disponibilidad de cupos
            </Link>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {programs.map((program) => (
              <li key={program.name} className="rounded-xl border border-stone-200 p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                  {program.area}
                </p>
                <h3 className="mt-1 text-lg font-bold">{program.name}</h3>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-3">
        {[
          {
            title: 'Para estudiantes y acudientes',
            text: 'Inscripción en línea, consulta de matrícula, docente, grupo, salón, horarios y progreso cualitativo.',
          },
          {
            title: 'Para educadores',
            text: 'Grupos asignados, listado de estudiantes, registro de asistencia y evaluación cualitativa.',
          },
          {
            title: 'Para administración',
            text: 'Gestión de programas, cupos, matrículas, usuarios, auditoría y solicitudes de datos.',
          },
        ].map((item) => (
          <article key={item.title} className="rounded-xl border border-stone-200 bg-white p-6">
            <h3 className="text-lg font-bold">{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">{item.text}</p>
          </article>
        ))}
      </section>

      <footer className="border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-stone-600 sm:flex-row sm:items-center sm:justify-between">
          <p>Centro Cultural Lucy Tejada · Pereira, Colombia</p>
          <nav aria-label="Enlaces legales" className="flex flex-wrap gap-4">
            <Link className="underline" href="/privacidad">
              Aviso de privacidad
            </Link>
            <Link className="underline" href="/terminos">
              Términos de uso
            </Link>
            <Link className="underline" href="/solicitudes">
              Solicitudes de datos
            </Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}
