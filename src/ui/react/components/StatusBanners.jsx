import { STATUS_TEXT, MESSAGES } from "../../copy.js";
import { Button } from "./Button.jsx";

const RESETTABLE = ["corrupt", "unsupported-version", "migration-failed"];

// Avisos del almacenamiento y errores de guardado. Se mantiene role="alert" para lectores de pantalla.
export function StatusBanners({ storage, saveError, onFresh }) {
  const banner = STATUS_TEXT[storage.status];
  return (
    <div aria-live="polite" className="mb-5 flex flex-col gap-3 empty:mb-0">
      {banner ? (
        <div role="alert" className="rounded-[3px] border-2 border-shop-ink bg-shop-yellow/25 px-4 py-3 text-[0.95rem]">
          <p>{banner}</p>
          {RESETTABLE.includes(storage.status) && storage.quarantineKey ? (
            <Button className="mt-3" onClick={onFresh}>
              Empezar de cero (el original queda guardado aparte)
            </Button>
          ) : null}
        </div>
      ) : null}
      {saveError ? (
        <div role="alert" className="rounded-[3px] border-2 border-shop-error bg-white px-4 py-3 text-[0.95rem] text-shop-error">
          <p>
            {MESSAGES[saveError.code] ?? "No se pudo confirmar la solicitud."} Tus datos siguen acá y podés reintentar.
          </p>
        </div>
      ) : null}
    </div>
  );
}
