"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const MOBILE_QUERY = "(max-width: 767px)";

function subscribeMobile(callback: () => void) {
  const mql = window.matchMedia(MOBILE_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getMobileSnapshot() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

function getMobileServerSnapshot() {
  return false;
}

/**
 * Em mobile, o botão só aparece depois de o fundo da secção hero (#inicio) subir
 * acima de metade do ecrã — sinalizado via IntersectionObserver com rootMargin
 * "-50% 0 0 0" (o "root" efetivo passa a ser só a metade inferior do ecrã).
 * Em desktop (md e acima) o comportamento é o original: sempre visível.
 */
export function WhatsAppFloat() {
  const isMobile = useSyncExternalStore(subscribeMobile, getMobileSnapshot, getMobileServerSnapshot);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!isMobile) return;

    const hero = document.getElementById("inicio");
    if (!hero) return;

    const observer = new IntersectionObserver(
      ([entry]) => setRevealed(!entry.isIntersecting),
      { rootMargin: "-50% 0px 0px 0px" }
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, [isMobile]);

  const hiddenFromA11y = isMobile && !revealed;

  return (
    <a
      href="https://wa.me/351933100964"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contactar via WhatsApp (abre num novo separador)"
      aria-hidden={hiddenFromA11y || undefined}
      tabIndex={hiddenFromA11y ? -1 : undefined}
      className={cn(
        "fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#188842] text-white shadow-lg outline-none transition-colors hover:bg-[#168841] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        "max-md:transition-[opacity,transform] max-md:duration-300 motion-reduce:max-md:transition-none",
        revealed
          ? "max-md:opacity-100 max-md:translate-y-0"
          : "max-md:opacity-0 max-md:translate-y-2 max-md:pointer-events-none"
      )}
    >
      <MessageCircle className="h-7 w-7" aria-hidden="true" />
    </a>
  );
}
