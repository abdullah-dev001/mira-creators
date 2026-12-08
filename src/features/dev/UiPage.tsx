import { AdminHomeSample } from "./AdminHomeSample";
import { ComponentGallery } from "./ComponentGallery";

/** /dev/ui (dev server only). The toggle in the sample top bar also themes dialogs and toasts. */
export function Component() {
  return (
    <main>
      <AdminHomeSample />
      {(["dark", "light"] as const).map((theme) => (
        <section key={theme} data-theme={theme} className="bg-bg p-4 text-text sm:p-7">
          <h2 className="mb-4 text-h3">All components, {theme}</h2>
          <ComponentGallery theme={theme} />
        </section>
      ))}
    </main>
  );
}
