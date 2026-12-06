import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/dm-sans/opsz.css";
import "@/styles/index.css";
import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "@/app/App";

const root = document.getElementById("root")!;
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

// The production build prerenders "/" into #root, so hydrate it; in dev it is empty.
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
