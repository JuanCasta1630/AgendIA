"use client";

import { Download, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function getInstallInstructions() {
  const userAgent = navigator.userAgent.toLowerCase();

  if (/iphone|ipad|ipod/.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
    return [
      "Abre AgendIA en Safari.",
      "Toca Compartir y elige “Añadir a pantalla de inicio”.",
      "Confirma con “Añadir” para tener el acceso directo junto a tus apps.",
    ];
  }

  if (/android/.test(userAgent)) {
    return [
      "Abre AgendIA en Chrome.",
      "Toca el menú ⋮ y elige “Instalar aplicación” o “Añadir a pantalla de inicio”.",
      "Confirma la instalación para acceder desde el ícono de AgendIA.",
    ];
  }

  return [
    "Abre AgendIA en Chrome o Edge.",
    "Selecciona el ícono de instalación en la barra de direcciones o “Instalar AgendIA” en el menú.",
    "Confirma para abrirla directamente desde tu dispositivo.",
  ];
}

export default function InstallApp() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [instructions, setInstructions] = useState<string[]>([]);
  const [installError, setInstallError] = useState<string | null>(null);

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setShowInstructions(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    setInstallError(null);

    if (!installPrompt) {
      setInstructions(getInstallInstructions());
      setShowInstructions((visible) => !visible);
      return;
    }

    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (outcome === "accepted") {
        setIsInstalled(true);
        setShowInstructions(false);
      } else {
        setInstructions(getInstallInstructions());
        setShowInstructions(true);
      }
    } catch (error) {
      console.error("No se pudo iniciar la instalación de AgendIA.", error);
      setInstallError("No se pudo abrir la instalación automática. Puedes seguir los pasos manuales.");
      setInstructions(getInstallInstructions());
      setShowInstructions(true);
    }
  };

  return (
    <section
      aria-labelledby="install-app-title"
      className="rounded-2xl border border-[#cbd8ce] bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#e8f0e9] text-[#174e43]">
            <Smartphone aria-hidden="true" size={25} />
          </span>
          <div>
            <p className="text-sm font-bold uppercase tracking-wide text-[#a63d2b]">Acceso directo</p>
            <h2 id="install-app-title" className="mt-1 text-xl font-extrabold text-[#172521]">
              Lleva AgendIA en tu dispositivo
            </h2>
            <p className="mt-2 max-w-xl text-base leading-6 text-[#52635d]">
              Instálala en la pantalla de inicio para abrir citas y turnos con un toque. No necesitas descargarla de una tienda.
            </p>
          </div>
        </div>

        <button
          aria-controls="install-app-instructions"
          aria-expanded={showInstructions}
          className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#174e43] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#103d34] disabled:cursor-default disabled:bg-[#e8f0e9] disabled:text-[#174e43]"
          disabled={isInstalled}
          onClick={handleInstall}
          type="button"
        >
          <Download aria-hidden="true" size={19} />
          {isInstalled ? "AgendIA ya está instalada" : installPrompt ? "Instalar ahora" : showInstructions ? "Ocultar pasos" : "Cómo instalarla"}
        </button>
      </div>

      {installError && (
        <p className="mt-4 text-base font-medium text-[#a63d2b]" role="alert">
          {installError}
        </p>
      )}

      <div
        className="mt-5 rounded-xl bg-[#f5f7f3] p-4 sm:p-5"
        hidden={!showInstructions}
        id="install-app-instructions"
      >
        <h3 className="font-bold text-[#172521]">Instálala desde el navegador</h3>
        <ol className="mt-2 list-inside list-decimal space-y-2 text-base leading-6 text-[#52635d]">
          {instructions.map((instruction) => (
            <li key={instruction}>{instruction}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}
