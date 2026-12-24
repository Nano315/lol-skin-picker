import { useId, type ReactNode } from "react";
import { Toggle } from "@/components/ui";
import { cn } from "@/lib/utils";

type RowProps = {
  label: string;
  description?: string;
  /** Id du controle : le texte devient alors cliquable. */
  htmlFor?: string;
  children: ReactNode;
};

/** Un reglage : son nom, ce qu'il change, et son controle a droite. */
export function SettingRow({ label, description, htmlFor, children }: RowProps) {
  const Text = htmlFor ? "label" : "div";
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/[0.05] py-3.5 last:border-0">
      <Text
        htmlFor={htmlFor}
        className={cn("flex min-w-0 flex-col gap-0.5", htmlFor && "cursor-pointer")}
      >
        <span className="text-sm font-semibold text-white">{label}</span>
        {description && (
          <span className="text-xs leading-relaxed text-white/65">
            {description}
          </span>
        )}
      </Text>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

type ToggleRowProps = Omit<RowProps, "htmlFor" | "children"> & {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled,
}: ToggleRowProps) {
  const id = useId();
  return (
    <SettingRow label={label} description={description} htmlFor={id}>
      <Toggle
        id={id}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        aria-label={label}
      />
    </SettingRow>
  );
}
