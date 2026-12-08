import { useMe } from "../api";
import { LogoutButton } from "../components/LogoutButton";

const titles = { admin: "Admin home", brand: "Brand home", creator: "Creator home" };

/** Empty role home until the app shell (P03). The guards guarantee the role matches the URL. */
export function Component() {
  const { data: me } = useMe();
  if (!me) return null;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-h3">{titles[me.role]}</h1>
      {me.full_name && <p className="text-muted">{me.full_name}</p>}
      <LogoutButton variant="outline" />
    </main>
  );
}
