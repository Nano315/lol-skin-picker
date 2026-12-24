import { ShieldCheck } from "lucide-react";
import { api } from "@/features/api";
import { cn } from "@/lib/utils";

/**
 * La reponse a "vais-je etre banni ?". Elle decrit ce que fait l'app : jamais
 * de promesse d'absence de sanction, ni d'accord de Riot.
 */
export default function SafetyNote({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <ShieldCheck
        className="mt-0.5 h-4 w-4 shrink-0 text-accent-light"
        aria-hidden
      />
      <p className="m-0 text-sm leading-relaxed text-white/75">
        <strong className="font-semibold text-white">Is it safe?</strong> Skin
        Picker only equips skins you own, through the League client. It never
        changes game files.{" "}
        <button
          type="button"
          onClick={() => void api.openExternal("https://skinpicker.app/safety")}
          className="font-semibold text-accent-light underline underline-offset-2 transition-colors hover:text-white"
        >
          Learn more
        </button>
      </p>
    </div>
  );
}
