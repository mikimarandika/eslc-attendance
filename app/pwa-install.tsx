"use client";

import { useEffect, useState } from "react";
import { Download, CheckCircle2, Smartphone, X } from "lucide-react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches
      || ("standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    setInstalled(isStandalone);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setHelpOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function installApp() {
    if (installed) return;
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      setInstallPrompt(null);
      return;
    }
    setHelpOpen(true);
  }

  return (
    <>
      <button className={`install-button ${installed ? "is-installed" : ""}`} onClick={() => void installApp()} type="button">
        {installed ? <CheckCircle2 size={16} /> : <Download size={16} />}
        <span>{installed ? "Terpasang" : "Instal App"}</span>
      </button>

      {helpOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setHelpOpen(false); }}>
          <section className="install-modal" role="dialog" aria-modal="true" aria-labelledby="install-title">
            <button className="modal-close" onClick={() => setHelpOpen(false)} aria-label="Tutup"><X size={19} /></button>
            <div className="modal-qr-icon"><Smartphone size={22} /></div>
            <span className="eyebrow">ESLC MOBILE APP</span>
            <h2 id="install-title">Tambahkan ESLC ke HP</h2>
            <p>Gunakan menu browser untuk memasang aplikasi ke layar utama.</p>
            <div className="install-instructions">
              <strong>Android · Chrome</strong>
              <ol>
                <li>Ketuk menu tiga titik di pojok kanan atas Chrome.</li>
                <li>Pilih <b>Install app</b> atau <b>Add to Home screen</b>.</li>
                <li>Konfirmasi pemasangan ESLC.</li>
              </ol>
              <strong>iPhone · Safari</strong>
              <ol>
                <li>Ketuk tombol <b>Share</b> di Safari.</li>
                <li>Pilih <b>Add to Home Screen</b>.</li>
                <li>Ketuk <b>Add</b>.</li>
              </ol>
            </div>
            <button className="primary-button full-button" onClick={() => setHelpOpen(false)}>Mengerti</button>
          </section>
        </div>
      )}
    </>
  );
}
