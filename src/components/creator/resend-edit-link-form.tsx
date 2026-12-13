"use client";

import { useActionState, useId } from "react";
import {
  resendEditLinkAction,
  type MagicLinkFormState,
} from "@/actions/magic-link";
import { Button } from "@/components/ui/button";

const INITIAL_STATE: MagicLinkFormState = { status: "idle", message: "" };

export function ResendEditLinkForm() {
  const emailId = useId();
  const [state, dispatch, isPending] = useActionState<
    MagicLinkFormState,
    FormData
  >(resendEditLinkAction, INITIAL_STATE);

  return (
    <form action={dispatch} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label
          htmlFor={emailId}
          className="text-sm font-medium text-ink-soft"
        >
          Informe o e-mail usado na compra para receber um novo link
        </label>
        <input
          id={emailId}
          type="email"
          name="email"
          required
          placeholder="voce@exemplo.com"
          className="rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
        />
      </div>
      <Button variant="primary"
        type="submit"
        disabled={isPending}

      >
        {isPending ? "Enviando..." : "Reenviar link de edição"}
      </Button>
      {state.status !== "idle" ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={`text-sm font-medium ${
            state.status === "error" ? "text-red-700" : "text-emerald-700"
          }`}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
