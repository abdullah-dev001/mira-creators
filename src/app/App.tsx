import LandingPage from "@/features/website/pages/LandingPage";

/**
 * W1 has a single page, so no router is mounted yet (keeps the bundle small for Lighthouse).
 * When more routes arrive, mount react-router here (BrowserRouter / StaticRouter in entry-server).
 */
export function App() {
  return <LandingPage />;
}
