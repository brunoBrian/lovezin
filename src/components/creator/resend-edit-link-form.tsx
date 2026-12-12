"use client";

import { useActionState, useId } from "react";
import {
  resendEditLinkAction,
  type MagicLinkFormState,
} from "@/actions/magic-link";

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
          className="text-xs font-medium text-neutral-700"
        >
          Informe o e-mail usado na compra para receber um novo link
        </label>
        <input
          id={emailId}
          type="email"
          name="email"
          required
          placeholder="voce@exemplo.com"
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15"
        />
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
      >
        {isPending ? "Enviando..." : "Reenviar link de edição"}
      </button>
      {state.status !== "idle" ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          className={`text-xs font-medium ${
            state.status === "error" ? "text-red-700" : "text-emerald-700"
          }`}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
