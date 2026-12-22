import Script from "next/script";
import { bundle } from "../server/bundle.js";
export const dynamic = "force-dynamic";
export default function Home() {
  const { version } = bundle();
  return (
    <>
      <aside>
        <strong>
          <i />
          FinPilot
        </strong>
        <nav id="menu" />
        <footer>
          Local workspace · INR
          <br />
          <a href="/credits.txt">Credits</a>
        </footer>
      </aside>
      <main>
        <header className="flex">
          <b>Finance workspace</b>
          <div id="sync" role="status">
            Connecting…
          </div>
        </header>
        <article id="app">Loading ledger…</article>
      </main>
      <dialog id="modal" />
      <Script src={`/client.js?v=${version}`} strategy="afterInteractive" />
    </>
  );
}
