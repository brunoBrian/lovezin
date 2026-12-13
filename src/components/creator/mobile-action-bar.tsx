"use client";

import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface MobileActionBarPrimary {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export interface MobileActionBarProps {
  /** Sem `onBack` (primeira etapa) não há botão Voltar. */
  onBack?: () => void;
  onPreview: () => void;
  /** Sem `primary` a barra mostra só Voltar e Prévia. */
  primary?: MobileActionBarPrimary;
}

/**
 * Barra fixa no rodapé abaixo de `lg`: Voltar, Prévia e a ação principal da
 * tela. No desktop os botões no fim de cada etapa continuam visíveis.
 */
export function MobileActionBar({
  onBack,
  onPreview,
  primary,
}: MobileActionBarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Ações da etapa"
      className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-line bg-cream/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden"
    >
      {onBack ? (
        <Button variant="secondary" onClick={onBack}>
          Voltar
        </Button>
      ) : null}
      <Button variant="ghost" onClick={onPreview}>
        <Eye className="h-5 w-5" aria-hidden="true" />
        Prévia
      </Button>
      {primary ? (
        <Button
          className="ml-auto min-w-0 flex-1 text-center leading-tight"
          onClick={primary.onClick}
          disabled={primary.disabled}
        >
          {primary.label}
        </Button>
      ) : null}
    </div>
  );
}
