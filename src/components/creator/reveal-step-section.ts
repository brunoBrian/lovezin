/**
 * Ao trocar de etapa/sub-etapa: rola a seção ativa até o topo e leva o foco
 * ao título (h2) dela, sem nova rolagem (sem h2, foca a própria seção).
 * Seções ocultas (`hidden`) são ignoradas.
 */
export function revealStepSection(
  section: HTMLElement,
  { scroll = true }: { scroll?: boolean } = {}
): void {
  if (section.closest("[hidden]")) return;

  if (scroll) {
    const reduceMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // jsdom não implementa scrollIntoView.
    section.scrollIntoView?.({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  const heading = section.querySelector<HTMLElement>("h2") ?? section;
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
}
