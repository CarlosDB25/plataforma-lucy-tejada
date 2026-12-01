import Link from 'next/link';
import { EnrollmentForm } from '@/components/EnrollmentForm';

export const metadata = { title: 'Inscripción' };

export default function EnrollmentPage() {
  return (
    <main id="contenido" className="mx-auto max-w-4xl px-4 py-12">
      <Link className="text-sm font-semibold text-amber-800 underline" href="/">
        ← Volver al inicio
      </Link>
      <div className="mt-6 max-w-2xl">
        <h1 className="text-3xl font-black">Inscripción a programas formativos</h1>
        <p className="mt-3 text-stone-700">
          Completa los datos del estudiante. Si es menor de 18 años, registra también los datos de
          su acudiente o representante legal. Al finalizar, el sistema validará el cupo y enviará las
          credenciales al correo correspondiente.
        </p>
      </div>
      <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <EnrollmentForm />
      </div>
    </main>
  );
}
