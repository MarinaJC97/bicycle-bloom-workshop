export const validRequest = (overrides = {}) => ({
  id: "seed-1",
  code: "P-0005",
  tipo: "Montaña",
  rodado: "29",
  servicio: "Puesta a punto",
  frenosHidraulicos: true,
  descripcion: "Revisión general",
  fecha: "2026-12-07",
  range: { minimum: 48000, maximum: 67000 },
  status: "Recibido",
  createdAt: "2026-12-01T12:00:00.000Z",
  ...overrides,
});

export const makeCommand = (overrides = {}) => ({
  id: "cmd-1",
  type: "create-request",
  expectedRevision: 1,
  payload: {
    requestId: "req-6",
    tipo: "Montaña",
    rodado: "29",
    servicio: "Puesta a punto",
    frenosHidraulicos: true,
    fecha: "2026-12-07",
  },
  ...overrides,
});
