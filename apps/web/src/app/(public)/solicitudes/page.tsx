import Link from 'next/link';

export const metadata = { title: 'Solicitudes de datos' };

export default function DataRequestsPage() {
  return (
    <main id="contenido" className="mx-auto max-w-3xl px-4 py-12">
      <Link className="text-sm font-semibold text-amber-800 underline" href="/">
        ← Volver al inicio
      </Link>
      <h1 className="mt-6 text-3xl font-black">Solicitudes de datos personales</h1>
      <p className="mt-3 text-stone-700">
        Aquí puedes solicitar acceso, rectificación, supresión o revocación de la autorización
        sobre tus datos personales. Si el titular es menor de edad, la solicitud debe presentarla su
        acudiente autorizado.
      </p>

      <div className="mt-8 rounded-xl border border-stone-200 bg-white p-6">
        <h2 className="text-lg font-bold">Canales habilitados en el MVP</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-stone-700">
          <li>Correo institucional del centro: datos@lucytejada.local (temporal para el MVP).</li>
          <li>Atención presencial en la sede administrativa del Centro Cultural Lucy Tejada.</li>
          <li>Formulario en línea: pendiente de implementación en la Fase 5 (legal y administración).</li>
        </ul>
        <p className="mt-4 text-sm text-stone-600">
          Incluye nombre completo, documento de identidad, correo de contacto, tipo de solicitud y
          una descripción clara. El centro responderá consultas en un plazo máximo de 10 días
          hábiles y reclamos en un plazo máximo de 15 días hábiles.
        </p>
      </div>

      <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <strong>Nota de implementación:</strong> el formulario y el flujo administrativo de
        solicitudes se implementan en la Fase 5. Hasta entonces, este canal manual permite cumplir
        con la atención básica.
      </div>
    </main>
  );
}
