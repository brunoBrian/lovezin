import { BrandSeal } from "./brand-seal";

export function BrandSignature({ className }: { className?: string }) {
  return (
    <footer
      className={`flex items-center justify-center gap-2 border-t border-[var(--border)] pt-6 text-center font-[family-name:var(--font-brand)] text-sm text-[var(--fg-muted)]${className ? ` ${className}` : ""}`}
    >
      <BrandSeal color="var(--accent)" letterColor="var(--accent-fg)" size={20} />
      <span>
        Feito com{" "}
        <a
          href="https://recordarme.com.br"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline underline-offset-2 transition-colors hover:text-[var(--accent)]"
        >
          Recordarme
        </a>
      </span>
    </footer>
  );
}
