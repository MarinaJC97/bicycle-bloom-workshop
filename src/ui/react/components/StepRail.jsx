import { CheckIcon } from "./icons.jsx";

const steps = [
  { id: "form", label: "Datos" },
  { id: "review", label: "Revisión" },
  { id: "confirmed", label: "Listo" },
];

// Secuencia real del recorrido: los tres pasos justifican la numeración.
export function StepRail({ current }) {
  const activeIndex = steps.findIndex(step => step.id === current);
  return (
    <nav aria-label="Pasos de la solicitud" className="mb-5">
      <ol className="grid grid-cols-3 gap-px">
        {steps.map((step, index) => {
          const state = index < activeIndex ? "done" : index === activeIndex ? "current" : "next";
          return (
            <li
              key={step.id}
              aria-current={state === "current" ? "step" : undefined}
              className={`step-link flex items-center justify-between gap-2 border-t-2 py-2 pr-2 ${
                state === "next" ? "border-shop-ink/15 text-shop-ink/45" : "border-shop-ink text-shop-ink"
              }`}
            >
              <span className="flex items-center gap-1.5">
                <span
                  className={`grid size-5 place-items-center rounded-full text-[0.725rem] font-bold ${
                    state === "current" ? "bg-shop-yellow text-shop-ink" : state === "done" ? "bg-shop-ink text-white" : "bg-shop-ink/10"
                  }`}
                >
                  {state === "done" ? <CheckIcon className="size-3.5" /> : index + 1}
                </span>
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
