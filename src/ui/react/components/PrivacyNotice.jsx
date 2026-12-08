// Aviso de privacidad y almacenamiento. Solo describe lo que la app hace hoy.
const ITEMS = [
  {
    title: "Qué datos pedimos",
    body: "Solo lo necesario para estimar el presupuesto: tipo de bici, rodado, servicio, si tiene frenos hidráulicos, una descripción opcional y el día en que la traés. No pedimos nombre, teléfono, correo ni datos de pago.",
  },
  {
    title: "Para qué los usamos",
    body: "Para calcular el precio orientativo, numerar la solicitud y mostrarla en el panel de solicitudes guardadas.",
  },
  {
    title: "Dónde se guardan y cuánto tiempo",
    body: "Se guardan únicamente en el almacenamiento local (localStorage) de este navegador, en este dispositivo. No se envían a ningún servidor ni a terceros. Quedan ahí hasta que borres los datos del sitio desde la configuración del navegador; en modo privado se pueden perder al cerrar la ventana.",
  },
  {
    title: "Limitaciones",
    body: "Como los datos no salen de tu dispositivo, el taller no los recibe: no los vemos desde otro equipo ni podemos recuperarlos si los borrás. Cualquier persona que use este navegador puede verlos.",
  },
  {
    title: "Cookies",
    body: "Esta app no usa cookies propias ni de terceros, ni herramientas de seguimiento o publicidad. Las fuentes tipográficas se sirven desde el mismo sitio.",
  },
  {
    title: "Información legal",
    body: "Esta es una demostración. El aviso describe el funcionamiento técnico de la app y no constituye una certificación de cumplimiento normativo.",
  },
];

export function PrivacyNotice() {
  return (
    <section id="privacidad" aria-labelledby="privacy-title" className="mt-12 rounded-[4px] border border-shop-ink/12 bg-white p-5 sm:p-7">
      <h2 id="privacy-title" className="text-[1.6rem] sm:text-[1.9rem]">
        Privacidad y datos
      </h2>
      <p className="mt-1 max-w-[60ch] text-[0.95rem] text-shop-ink/70">
        Kromos Bicicletas no usa cookies y tus solicitudes nunca salen de este navegador.
      </p>
      <dl className="mt-5 grid gap-x-8 gap-y-4 md:grid-cols-2">
        {ITEMS.map(item => (
          <div key={item.title} className="min-w-0 border-t border-shop-ink/12 pt-3">
            <dt className="font-display text-[1.15rem] font-semibold">{item.title}</dt>
            <dd className="mt-1 text-[0.92rem] text-shop-ink/70">{item.body}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
