// Marcas del taller: engranaje y llave. Decorativas para lectores de pantalla.
export function GearIcon({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="12" fill="none" stroke="currentColor" strokeWidth="7" strokeDasharray="5.2 4.7" />
      <circle cx="20" cy="20" r="10" fill="currentColor" />
      <circle cx="20" cy="20" r="4" fill="var(--color-shop-yellow)" />
    </svg>
  );
}

export function WrenchIcon({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <path d="M28 4a9 9 0 0 0-8 12L5 31a3 3 0 0 0 4 4l15-15a9 9 0 0 0 12-8l-6 3-4-4 3-6z" fill="currentColor" />
    </svg>
  );
}

export function CheckIcon({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d="M4 10.5 8 14.5 16 5.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
