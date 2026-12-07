// Botones con jerarquía clara: primario amarillo, secundario contorno, texto sobrio.
const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[3px] px-5 font-display text-[1.0625rem] font-semibold " +
  "tracking-[0.01em] transition-colors disabled:cursor-wait disabled:opacity-60";

const variants = {
  primary: "border-2 border-shop-ink bg-shop-yellow text-shop-ink hover:bg-shop-yellow/85 active:bg-shop-yellow/70",
  secondary: "border-2 border-shop-ink bg-white text-shop-ink hover:bg-shop-bg active:bg-shop-ink/10",
  ghost: "border border-shop-ink/25 bg-transparent text-shop-ink hover:border-shop-ink hover:bg-white",
};

export function Button({ variant = "secondary", className = "", children, ...props }) {
  return (
    <button type="button" className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function SubmitButton({ className = "", children, ...props }) {
  return (
    <button type="submit" className={`${base} ${variants.primary} ${className}`} {...props}>
      {children}
    </button>
  );
}
