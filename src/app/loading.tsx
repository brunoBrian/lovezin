import { HeartHandshake } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF6F0]">
      <div className="flex flex-col items-center gap-3">
        <HeartHandshake className="h-8 w-8 animate-pulse text-[#8B2635]" />
        <p className="text-sm font-medium text-[#5C4D42]">Carregando...</p>
      </div>
    </div>
  );
}
