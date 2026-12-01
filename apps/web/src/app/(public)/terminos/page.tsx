import Link from 'next/link';

export const metadata = { title: 'Términos de uso' };

export default function TermsPage() {
  return (
    <main id="contenido" className="mx-auto max-w-3xl px-4 py-12">
      <Link className="text-sm font-semibold text-amber-800 underline" href="/">
        ← Volver al inicio
      </Link>
      <h1 className="mt-6 text-3xl font-black">Términos de uso</h1>
      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Versión preliminar para el MVP. El texto definitivo debe ser revisado y aprobado por el
        Centro Cultural Lucy Tejada antes de la puesta en producción.
      </p>

      <div className="mt-8 space-y-6 text-stone-700">
        <section>
          <h2 className="text-xl font-bold text-stone-900">1. Uso de la plataforma</h2>
          <p className="mt-2">
            La plataforma es una herramienta de gestión académica y administrativa del Centro
            Cultural Lucy Tejada. El acceso está restringido a estudiantes, acudientes autorizados,
            educadores y personal administrativo con credenciales válidas.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-stone-900">2. Responsabilidad de la cuenta</h2>
          <p className="mt-2">
            Cada usuario es responsable de custodiar sus credenciales. Las cuentas de estudiantes
            menores de edad son gestionadas por su acudiente autorizado. El uso indebido de la
            cuenta puede generar suspensión y las acciones legales correspondientes.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-stone-900">3. Información académica</h2>
          <p className="mt-2">
            La matrícula está sujeta a disponibilidad de cupos y a las reglas del centro. La
            asistencia y la evaluación cualitativa son registradas por los educadores asignados. La
            plataforma no emite calificaciones numéricas mientras el centro no apruebe una escala
            con equivalencias.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-stone-900">4. Conducta</h2>
          <p className="mt-2">
            No se permite intentar acceder a información de otros usuarios, alterar registros sin
            autorización, introducir código malicioso ni usar la plataforma para fines distintos a
            la formación artística y la gestión del centro.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-stone-900">5. Disponibilidad y cambios</h2>
          <p className="mt-2">
            El centro puede realizar mantenimientos programados y actualizar estos términos. Los
            cambios relevantes se comunicarán por los canales institucionales.
          </p>
        </section>
      </div>
    </main>
  );
}
