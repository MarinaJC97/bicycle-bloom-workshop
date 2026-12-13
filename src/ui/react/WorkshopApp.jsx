import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createStore } from "../../store.js";
import { getDefaultStorage } from "../../storage.js";
import { createRequestFlow, serviciosFor } from "../../request-flow.js";
import { BIKE_RODADOS } from "../../rules.js";
import { filterRequests, summarize } from "../../queries.js";
import { EMPTY_FILTERS } from "../copy.js";
import { SiteHeader } from "./components/SiteHeader.jsx";
import { StepRail } from "./components/StepRail.jsx";
import { StatusBanners } from "./components/StatusBanners.jsx";
import { RequestForm } from "./components/RequestForm.jsx";
import { ReviewStep } from "./components/ReviewStep.jsx";
import { ConfirmationStep } from "./components/ConfirmationStep.jsx";
import { RequestsPanel } from "./components/RequestsPanel.jsx";
import { PrivacyNotice } from "./components/PrivacyNotice.jsx";
import { HOURS } from "./serviceLabels.js";

const INTRO = [
  {
    title: "Armado con criterio",
    body: "Bicis nuevas armadas pieza por pieza, con torque y ajuste final antes de entregar.",
  },
  {
    title: "Puesta a punto honesta",
    body: "Revisamos transmisión, frenos y ruedas. Te decimos qué necesita y qué puede esperar.",
  },
  {
    title: "Frenos hidráulicos",
    body: "Purgado y centrado de rueda en el día, con repuesto de fábrica cuando hace falta.",
  },
];

function Intro() {
  return (
    <section aria-labelledby="intro-title" className="hidden lg:block">
      <p className="text-[0.8rem] font-semibold text-shop-ink/55">Kromos Bicicletas · taller de barrio, oficio de siempre</p>
      <h1 id="intro-title" className="mt-2 text-[3.3rem] font-semibold leading-[0.95] tracking-[-0.02em]">
        Tu bici
        <br />
        lista para
        <br />
        <span className="relative inline-block">
          <span className="relative z-10">salir.</span>
          <span className="absolute inset-x-0 bottom-1 -z-0 h-4 bg-shop-yellow" aria-hidden="true" />
        </span>
      </h1>
      <p className="mt-5 max-w-[40ch] text-[1.02rem] text-shop-ink/70">
        Contanos qué bici tenés y qué le pasa para obtener un presupuesto orientativo.
        Esta demostración guarda la solicitud en tu navegador; no la envía al taller.
      </p>

      <ul className="mt-8 divide-y divide-shop-ink/12 border-y border-shop-ink/12">
        {INTRO.map(item => (
          <li key={item.title} className="py-4">
            <h3 className="text-[1.2rem] font-semibold">{item.title}</h3>
            <p className="mt-1 max-w-[46ch] text-[0.92rem] text-shop-ink/65">{item.body}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <h3 className="text-[1.2rem] font-semibold">Horarios del taller</h3>
        <dl className="mt-1 text-[0.92rem] text-shop-ink/70">
          {HOURS.map(item => (
            <div key={item.days} className="flex gap-2">
              <dt className="font-semibold">{item.days}:</dt>
              <dd>{item.time}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-1 text-[0.8rem] text-shop-ink/55">Horarios informativos. Domingos cerrado.</p>
      </div>

      <div className="mt-6 flex items-center gap-3 text-[0.85rem] text-shop-ink/60">
        <span className="hazard-rule h-1.5 w-14 shrink-0 rounded-full" aria-hidden="true" />
        Sin pagos online. El precio definitivo lo determina el taller al revisar la bicicleta.
      </div>
    </section>
  );
}

export function WorkshopApp({ store: injectedStore } = {}) {
  const storeRef = useRef(null);
  if (!storeRef.current) {
    const store = injectedStore ?? createStore({ storage: getDefaultStorage() });
    store.init();
    storeRef.current = { store, flow: createRequestFlow({ store }) };
  }
  const { store, flow } = storeRef.current;

  const [view, setView] = useState(() => flow.getView());
  const [state, setState] = useState(() => store.getState());
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [busy, setBusy] = useState(false);
  const [focusError, setFocusError] = useState(false);

  const sync = useCallback(() => {
    setView(flow.getView());
    setState(store.getState());
  }, [flow, store]);

  const handleFieldChange = useCallback(
    (name, value) => {
      try {
        flow.setField(name, value);
      } catch {
        // El flujo rechaza ediciones fuera del formulario; la vista no cambia.
      }
      setFocusError(false);
      setView(flow.getView());
    },
    [flow],
  );

  const handleReview = useCallback(() => {
    const result = flow.review();
    setFocusError(!result.ok);
    sync();
  }, [flow, sync]);

  const handleConfirm = useCallback(async () => {
    setBusy(true);
    // Deja pintar el estado "Confirmando…" antes de la operación síncrona de guardado.
    await new Promise(resolve => setTimeout(resolve, 0));
    try {
      flow.confirm();
    } finally {
      setBusy(false);
      sync();
    }
  }, [flow, sync]);

  const handleBack = useCallback(() => {
    flow.back();
    setFocusError(false);
    sync();
  }, [flow, sync]);

  const handleNew = useCallback(() => {
    flow.startNew();
    setFocusError(false);
    sync();
  }, [flow, sync]);

  const handleFresh = useCallback(() => {
    try {
      store.startFresh();
    } catch {
      // El aviso de bloqueo sigue visible.
    }
    sync();
  }, [store, sync]);

  const summary = useMemo(() => (state ? summarize(state) : null), [state]);
  const visibleRequests = useMemo(
    () => (state ? filterRequests(state, filters) : []),
    [state, filters],
  );
  const panelOptions = useMemo(
    () => ({ tipos: Object.keys(BIKE_RODADOS), servicios: serviciosFor() }),
    [],
  );

  const storage = view.storage;
  const blocked = !storage.writable && storage.status !== "uninitialized" && state === null;

  return (
    <div className="min-h-dvh">
      <SiteHeader proximoCodigo={summary?.proximoCodigo} />

      <main id="main" className="mx-auto max-w-[1180px] px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-12">
          <Intro />
          <div className="min-w-0">
            <div className="lg:hidden">
              <h1 className="text-[2.2rem] font-semibold leading-[1.02]">Tu bici lista para salir.</h1>
              <p className="mt-2 text-[0.95rem] text-shop-ink/65">Solicitá un presupuesto para tu bici.</p>
              <p className="mt-1 text-[0.85rem] text-shop-ink/60">
                Horarios: {HOURS.map(item => `${item.days.toLowerCase()} de ${item.time}`).join(" · ")}.
              </p>
            </div>

            <div className="mt-5 lg:mt-0">
              <StepRail current={view.step} />
            </div>

            <StatusBanners storage={storage} saveError={view.saveError} onFresh={handleFresh} />

            <div id="step">
              {blocked ? null : view.step === "review" ? (
                <ReviewStep view={view} onBack={handleBack} onConfirm={handleConfirm} busy={busy} />
              ) : view.step === "confirmed" ? (
                <ConfirmationStep view={view} onNew={handleNew} request={state?.requests.find(r => r.id === view.confirmation?.requestId)} />
              ) : (
                <RequestForm
                  view={view}
                  onSubmit={handleReview}
                  onFieldChange={handleFieldChange}
                  focusError={focusError}
                />
              )}
            </div>
          </div>
        </div>

        {state && summary ? (
          <div id="panel" className="mt-12">
            <RequestsPanel
              requests={visibleRequests}
              summary={summary}
              filters={filters}
              options={panelOptions}
              onChange={(name, value) => setFilters(prev => ({ ...prev, [name]: value }))}
              onClear={setFilters}
            />
          </div>
        ) : null}
        <PrivacyNotice />
      </main>

      <footer className="border-t border-shop-ink/12 py-6">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-2 px-4 text-[0.82rem] text-shop-ink/55 sm:px-6 lg:px-10">
          <p>Kromos Bicicletas · demostración local, sin pagos ni cuentas.</p>
          <p>Los datos se guardan solo en este navegador. <a href="#privacidad" className="font-semibold text-shop-ink underline underline-offset-2">Privacidad y cookies</a></p>
        </div>
      </footer>
    </div>
  );
}
