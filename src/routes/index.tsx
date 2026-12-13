import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

// WorkshopApp usa localStorage desde su primer render: se monta solo en el navegador, como en Vite.
const WorkshopApp = lazy(() =>
  import("../ui/react/WorkshopApp.jsx").then((m) => ({ default: m.WorkshopApp })),
);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Kromos Bicicletas — Pedí tu presupuesto" },
      { name: "description", content: "Solicitá un presupuesto orientativo para tu bici en Kromos Bicicletas. Demostración local: no se envían datos al taller ni se reservan citas." },
      { property: "og:title", content: "Kromos Bicicletas — Pedí tu presupuesto" },
      { property: "og:description", content: "Solicitá un presupuesto orientativo para tu bici en Kromos Bicicletas. Demostración local: no se envían datos al taller ni se reservan citas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const fallback = <noscript>Necesitás activar JavaScript para solicitar un presupuesto.</noscript>;
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={null}>
        <WorkshopApp />
      </Suspense>
    </ClientOnly>
  );
}
