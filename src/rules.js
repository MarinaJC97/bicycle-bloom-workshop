export const BIKE_RODADOS = Object.freeze({
  Montaña: ["26", "27.5", "29"],
  Urbana: ["26", "28", "700c"],
  Ruta: ["700c"],
  Gravel: ["700c"],
});

export const SERVICES = Object.freeze({
  "Armado de bici nueva": 45000,
  "Puesta a punto": 38000,
  "Mantenimiento básico": 22000,
  "Centrado de rueda": 12000,
  "Purgado de frenos hidráulicos": 18000,
});

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidCalendarDate(value) {
  if (typeof value !== "string") return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthLengths = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= monthLengths[month - 1];
}

export function validateBikeSelection(tipo, rodado) {
  const allowed = BIKE_RODADOS[tipo];
  if (!allowed) return { valid: false, error: "Tipo de bicicleta inválido." };
  if (!allowed.includes(String(rodado))) {
    return { valid: false, error: `Rodado incompatible: ${tipo} requiere ${allowed.join(" o ")}.` };
  }
  return { valid: true };
}

export function normalizeBikeSelection(tipo, rodado) {
  if (!BIKE_RODADOS[tipo]) throw new Error("Tipo de bicicleta inválido.");
  if (tipo === "Ruta" || tipo === "Gravel") return { tipo, rodado: "700c" };
  return { tipo, rodado: BIKE_RODADOS[tipo].includes(String(rodado)) ? String(rodado) : "" };
}

export function estimateRange(servicio, frenosHidraulicos = false) {
  const base = SERVICES[servicio];
  if (base === undefined) throw new Error("Servicio inválido.");
  const minimum = base + (servicio === "Puesta a punto" && frenosHidraulicos ? 10000 : 0);
  const maximum = Math.round((minimum * 1.4) / 1000) * 1000;
  return { minimum, maximum };
}

export function validateBringDate(dateString, todayString) {
  if (!isValidCalendarDate(dateString) || !isValidCalendarDate(todayString)) {
    return { valid: false, error: "La fecha debe tener formato YYYY-MM-DD y ser una fecha real." };
  }
  if (dateString <= todayString) return { valid: false, error: "La fecha debe ser posterior a hoy." };
  const [y, m, d] = dateString.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (weekday === 0) return { valid: false, error: "El taller no recibe bicicletas los domingos." };
  return { valid: true };
}

export function nextRequestCode(existingRequests = []) {
  const max = existingRequests.reduce((max, request) => {
    const match = /^P-(\d+)$/.exec(request.code ?? "");
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `P-${String(max + 1).padStart(4, "0")}`;
}
