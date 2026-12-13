import { GearIcon, WrenchIcon } from "./icons.jsx";

export function SiteHeader({ proximoCodigo }) {
  return (
    <header className="bg-shop-ink text-white">
      <div className="hazard-rule h-1.5" aria-hidden="true" />
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6 lg:px-10">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-shop-yellow focus:px-3 focus:py-2 focus:text-shop-ink">
          Ir al contenido
        </a>
        <div className="flex items-center gap-3">
          <span className="flex items-center text-shop-yellow">
            <GearIcon className="size-9" />
            <WrenchIcon className="-ml-1 size-8" />
          </span>
          <span>
            <span className="block font-display text-[1.6rem] font-semibold leading-none tracking-[0.02em] text-shop-yellow">
              Kromos Bicicletas
            </span>
            <span className="mt-1 block text-[0.8rem] leading-none text-white/65">Armado, puesta a punto y frenos</span>
          </span>
        </div>
        <div className="flex items-center gap-4 text-[0.85rem] text-white/70">
          <span className="hidden sm:inline">Buenos Aires</span>
          {proximoCodigo ? (
            <span className="rounded-[3px] border border-white/20 px-2.5 py-1">
              Próximo código de solicitud <b className="font-semibold text-shop-yellow">{proximoCodigo}</b>
            </span>
          ) : null}
        </div>
      </div>
    </header>
  );
}
