"use client";

import { KeyRound, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import { adminLoginAction, type AdminLoginState } from "@/actions/admin";

const INITIAL_STATE: AdminLoginState = {
  status: "idle",
  message: "",
};

function formatCpfMask(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function AdminLoginForm() {
  const router = useRouter();
  const cpfId = useId();
  const passwordId = useId();
  const [cpfDisplay, setCpfDisplay] = useState("");
  const [state, dispatch, isPending] = useActionState(
    adminLoginAction,
    INITIAL_STATE
  );

  useEffect(() => {
    if (state.status === "authenticated") {
      startTransition(() => {
        router.refresh();
      });
    }
  }, [state.status, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF6F0] px-4 py-12 text-[#231B15]">
      <section
        aria-label="Login administrativo"
        className="flex w-full max-w-md flex-col gap-6 rounded-2xl border border-[#E5D9C8] bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E5D9C8] bg-[#FAF6F0] text-[#8B2635]">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#231B15]">
            Recordarme Admin
          </h1>
          <p className="text-xs text-[#5C4D42]">
            Acesso restrito. Entre com seu CPF e senha de administrador.
          </p>
        </div>

        <form action={dispatch} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={cpfId}
              className="text-xs font-semibold uppercase tracking-wider text-[#5C4D42]"
            >
              CPF
            </label>
            <input
              id={cpfId}
              name="cpf"
              type="text"
              inputMode="numeric"
              autoComplete="username"
              required
              value={cpfDisplay}
              onChange={(e) => setCpfDisplay(formatCpfMask(e.target.value))}
              placeholder="000.000.000-00"
              aria-describedby={
                state.status === "error" ? "admin-login-error" : undefined
              }
              className="rounded-xl border border-[#E5D9C8] bg-[#FAF6F0]/60 px-3.5 py-2.5 text-sm text-[#231B15] outline-none transition focus:border-[#8B2635] focus:bg-white focus:ring-2 focus:ring-[#8B2635]/15"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={passwordId}
              className="text-xs font-semibold uppercase tracking-wider text-[#5C4D42]"
            >
              Senha
            </label>
            <input
              id={passwordId}
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="••••••••"
              aria-describedby={
                state.status === "error" ? "admin-login-error" : undefined
              }
              className="rounded-xl border border-[#E5D9C8] bg-[#FAF6F0]/60 px-3.5 py-2.5 text-sm text-[#231B15] outline-none transition focus:border-[#8B2635] focus:bg-white focus:ring-2 focus:ring-[#8B2635]/15"
            />
          </div>

          {state.status === "error" && state.message ? (
            <p
              id="admin-login-error"
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700"
            >
              {state.message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#8B2635] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#731E2B] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>{isPending ? "Entrando..." : "Entrar no painel"}</span>
          </button>
        </form>
      </section>
    </main>
  );
}
