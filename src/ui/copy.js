// Formato y textos compartidos por la interfaz React y el render heredado.
export const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = n => `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
export const rangeText = r => `${money(r.minimum)} a ${money(r.maximum)}`;
export const dateText = iso => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join("/") : iso);

export const MESSAGES = {
  QUOTA_EXCEEDED: "No hay espacio para guardar. Liberá espacio del navegador y probá de nuevo.",
  WRITE_FAILED: "No pudimos guardar los datos. Probá de nuevo.",
  READ_FAILED: "No pudimos leer los datos guardados.",
  UNAVAILABLE: "Este navegador no permite guardar datos (¿modo privado o bloqueo de almacenamiento?).",
  CONFLICT: "Los datos cambiaron en otra pestaña. Recargá la página para seguir.",
  VERIFY_FAILED: "No pudimos comprobar que se guardara bien. Probá de nuevo.",
  BLOCKED: "Los datos guardados no se pueden usar todavía.",
};

export const STATUS_TEXT = {
  unavailable: "No se puede usar el almacenamiento del navegador, así que no se pueden guardar solicitudes.",
  "read-error": "No pudimos leer los datos guardados. No se modificó nada.",
  corrupt: "Los datos guardados están dañados. Guardamos una copia para diagnóstico y no se modificó el original.",
  "unsupported-version": "Los datos guardados son de una versión que esta página no conoce. No se modificaron.",
  "migration-failed": "No se pudieron actualizar los datos guardados. No se modificó el original.",
  "migration-unsaved": "Los datos se leyeron, pero por ahora no se pueden guardar cambios (sin espacio para el respaldo).",
  "seeded-unsaved": "No se pudieron guardar los datos iniciales; no podrás guardar solicitudes hasta resolverlo.",
};

export const EMPTY_FILTERS = { status: "", tipo: "", servicio: "", desde: "", hasta: "", texto: "" };
