/**
 * On logout: delete every Cache Storage entry except the precached app shell (code, fonts,
 * icons — no user data). The service worker caches no API data, but this also removes anything
 * a future runtime cache might hold, so the next person on the device sees nothing.
 */
export async function clearRuntimeCaches() {
  if (typeof caches === "undefined") return;
  try {
    const names = await caches.keys();
    await Promise.all(
      names.filter((n) => !n.startsWith("workbox-precache")).map((n) => caches.delete(n)),
    );
  } catch {
    // Private mode / blocked storage: nothing cached to clear.
  }
}
