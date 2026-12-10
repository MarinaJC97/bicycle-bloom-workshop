// Nombres y unidades del catálogo tal como los presenta el briefing.
// Solo cambian el texto visible: el valor interno de cada servicio sigue siendo el del núcleo.
const LABELS = {
  "Armado de bici nueva": { label: "Armado de bicicleta nueva", unit: "" },
  "Puesta a punto": { label: "Puesta a punto completa", unit: "" },
  "Mantenimiento básico": { label: "Mantenimiento básico", unit: "" },
  "Centrado de rueda": { label: "Centrado de rueda", unit: "por rueda" },
  "Purgado de frenos hidráulicos": { label: "Purgado hidráulico", unit: "por freno" },
};

export const serviceLabel = nombre => LABELS[nombre]?.label ?? nombre;
export const serviceUnit = nombre => LABELS[nombre]?.unit ?? "";

export const HOURS = [
  { days: "Lunes a viernes", time: "9 a 20 h" },
  { days: "Sábados", time: "9 a 13 h" },
];
export const HOURS_TEXT = "Lunes a viernes de 9 a 20 h y sábados de 9 a 13 h.";
