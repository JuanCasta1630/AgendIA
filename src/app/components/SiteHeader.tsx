"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export default function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/recepcion");

  useEffect(() => {
    if (!menuOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const links = [
    { href: "/agendar", label: "Agendar cita", style: "primary" },
    { href: "/turnos", label: "Solicitar turno", style: "secondary" },
    { href: "/cuenta", label: "Mi cuenta", style: "account" },
  ] as const;

  return (
    <header className="relative z-40 border-b border-[#dce3dc] bg-[#fbfcf9]/95">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:min-h-[76px]">
        <Link aria-label="AgendIA, inicio" className="flex min-h-12 items-center gap-3 rounded-lg" href="/">
          <Image
            alt=""
            aria-hidden="true"
            className="size-10 shrink-0 rounded-xl object-cover"
            height={40}
            priority
            src="/icons/agendia-icon-192.png"
            width={40}
          />
          <span>
            <span className="block text-xl font-extrabold leading-tight text-[#172521]">AgendIA</span>
            <span className="hidden text-xs font-medium text-[#52635d] sm:block">Atención clara y cercana</span>
          </span>
        </Link>

        {isAdminRoute ? (
          <span className="rounded-full border border-[#d7dfd8] bg-white px-3 py-2 text-xs font-bold text-[#52635d] sm:px-4 sm:text-sm">
            Personal autorizado
          </span>
        ) : (
          <>
            <nav aria-label="Navegación principal" className="hidden items-center gap-2 md:flex">
              {links.map((link) => (
                <Link
                  className={link.style === "primary"
                    ? "grid min-h-11 place-items-center rounded-lg bg-[#174e43] px-4 text-sm font-bold text-white transition-colors hover:bg-[#103d34]"
                    : link.style === "secondary"
                      ? "grid min-h-11 place-items-center rounded-lg border border-[#aebbb0] bg-white px-4 text-sm font-bold text-[#263b33] transition-colors hover:bg-[#edf2ed]"
                      : "grid min-h-11 place-items-center rounded-lg px-4 text-sm font-bold text-[#174e43] underline-offset-4 hover:bg-[#edf2ed] hover:underline"}
                  href={link.href}
                  key={link.href}
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            <button
              aria-controls="mobile-site-navigation"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Cerrar menú de navegación" : "Abrir menú de navegación"}
              className="grid size-12 shrink-0 place-items-center rounded-xl border border-[#b8c5bb] bg-white text-[#172521] transition-colors hover:bg-[#edf2ed] focus-visible:outline-offset-2 md:hidden"
              onClick={() => setMenuOpen((open) => !open)}
              type="button"
            >
              <span aria-hidden="true" className="flex w-5 flex-col gap-[5px]">
                <span className={`h-0.5 w-full rounded-full bg-current transition-transform ${menuOpen ? "translate-y-[7px] rotate-45" : ""}`} />
                <span className={`h-0.5 w-full rounded-full bg-current transition-opacity ${menuOpen ? "opacity-0" : ""}`} />
                <span className={`h-0.5 w-full rounded-full bg-current transition-transform ${menuOpen ? "-translate-y-[7px] -rotate-45" : ""}`} />
              </span>
            </button>
          </>
        )}
      </div>

      {!isAdminRoute && menuOpen && (
        <nav
          aria-label="Navegación principal para móvil"
          className="absolute inset-x-0 top-full border-b border-[#dce3dc] bg-[#fbfcf9] px-4 pb-4 shadow-lg md:hidden"
          id="mobile-site-navigation"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-2 pt-2">
            {links.map((link) => (
              <Link
                className="flex min-h-12 items-center rounded-lg px-4 text-base font-bold text-[#172521] transition-colors hover:bg-[#edf2ed] focus-visible:bg-[#edf2ed]"
                href={link.href}
                key={link.href}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
