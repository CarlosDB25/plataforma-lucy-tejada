import Link from 'next/link';

export const metadata = { title: 'Aviso de privacidad' };

export default function PrivacyPage() {
  return (
    <main id="contenido" className="mx-auto max-w-3xl px-4 py-12">
      <Link className="text-sm font-semibold text-amber-800 underline" href="/">
        ← Volver al inicio
      </Link>
      <h1 className="mt-6 text-3xl font-black">Aviso de privacidad</h1>
      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Versión preliminar para el MVP. El texto definitivo debe ser revisado y aprobado por el
        Centro Cultural Lucy Tejada y por su responsable de protección de datos antes de la puesta en
        producción.
      </p>

      <div className="mt-8 space-y-6 text-stone-700">
        <section>
          <h2 className="text-xl font-bold text-stone-900">1. Responsable del tratamiento</h2>
          <p className="mt-2">
            Centro Cultural Lucy Tejada, sede administrativa de la actividad cultural en Pereira,
            Risaralda, Colombia. Canal de atención: correo institucional y sede física del centro.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-stone-900">2. Finalidades</h2>
          <p className="mt-2">
            Los datos personales se tratan para gestionar inscripciones, matrículas, cupos,
            asignación de grupos y docentes, asistencia, evaluación cualitativa, comunicación
            académica, auditoría, atención de solicitudes y cumplimiento de obligaciones legales.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-stone-900">3. Datos de menores de edad</h2>
          <p className="mt-2">
            Cuando el estudiante es menor de 18 años, la inscripción exige los datos de su acudiente
            o representante legal y su autorización expresa. Las credenciales y notificaciones se
            envían al correo del acudiente, quien gestiona la cuenta en representación del menor.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-stone-900">4. Derechos del titular</h2>
          <p className="mt-2">
            El titular o su acudiente puede conocer, actualizar, rectificar y solicitar la supresión
            de sus datos, así como revocar la autorización, conforme a la Ley 1581 de 2012 y al
            Decreto 1377 de 2013. Las consultas se atienden en un plazo máximo de 10 días hábiles y
            los reclamos en un plazo máximo de 15 días hábiles.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-bold text-stone-900">5. Seguridad y conservación</h2>
          <p className="mt-2">
            La plataforma aplica controles de acceso por roles, cifrado en tránsito, hash de
            contraseñas, autenticación de dos factores para personal autorizado y registro de
            auditoría. Los periodos de conservación se definen por tipo de dato y finalidad con el
            responsable institucional.
          </p>
        </section>
      </div>

      <p className="mt-10 text-sm text-stone-600">
        Para ejercer tus derechos, visita{' '}
        <Link className="underline" href="/solicitudes">
          Solicitudes de datos
        </Link>
        .
      </p>
    </main>
  );
}
