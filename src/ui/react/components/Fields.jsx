// Controles base del formulario. Mantienen los ids estables que ya usan las pruebas.
const controlBase =
  "w-full rounded-[3px] border-2 border-shop-ink/85 bg-white px-3 py-2.5 font-sans text-[1.0625rem] text-shop-ink " +
  "transition-colors hover:border-shop-ink focus-visible:border-shop-ink disabled:cursor-not-allowed disabled:bg-shop-bg " +
  "disabled:text-shop-ink/50 aria-[invalid=true]:border-shop-error";

export const controlClass = controlBase;

export function Field({ id, label, error, hint, children, className = "" }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={`f-${id}`} className="text-[0.95rem] font-semibold text-shop-ink">
        {label}
      </label>
      {children}
      <p id={`e-${id}`} role={error ? "alert" : undefined} className="min-h-5 text-[0.85rem] leading-tight text-shop-error">
        {error ?? ""}
      </p>
      {hint ? <p className="-mt-1 text-[0.8rem] text-shop-ink/55">{hint}</p> : null}
    </div>
  );
}

export function Select({ id, value, onChange, options, placeholder, disabled = false, invalid = false, describedBy }) {
  return (
    <select
      id={`f-${id}`}
      data-field={id}
      value={value}
      onChange={event => onChange(event.target.value)}
      disabled={disabled}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={controlBase}
    >
      <option value="">{placeholder}</option>
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function TextArea({ id, value, onChange, invalid = false, describedBy, rows = 3 }) {
  return (
    <textarea
      id={`f-${id}`}
      data-field={id}
      rows={rows}
      value={value}
      onChange={event => onChange(event.target.value)}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={`${controlBase} resize-y`}
    />
  );
}

export function DateInput({ id, value, onChange, invalid = false, describedBy }) {
  return (
    <input
      type="date"
      id={`f-${id}`}
      data-field={id}
      value={value}
      onChange={event => onChange(event.target.value)}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={controlBase}
    />
  );
}

export function Checkbox({ id, label, checked, onChange }) {
  return (
    <div className="flex items-center gap-3 py-1">
      <input
        type="checkbox"
        id={`f-${id}`}
        data-field={id}
        checked={checked}
        onChange={event => onChange(event.target.checked)}
        className="size-5 shrink-0 cursor-pointer accent-shop-ink"
      />
      <label htmlFor={`f-${id}`} className="cursor-pointer text-[0.95rem] font-semibold text-shop-ink">
        {label}
      </label>
    </div>
  );
}
