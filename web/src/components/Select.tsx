import { Select as Base } from "@base-ui/react/select";
import { Icon } from "./Icon";

export interface SelectOption {
  value: string;
  label: string;
  detail?: string;
  aside?: string;
}

interface Props {
  label: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

export function Select({ label, options, value, onChange, disabled, className = "" }: Props) {
  const selected = options.find((o) => o.value === value);
  return (
    <Base.Root
      items={options}
      value={value}
      onValueChange={(next) => next !== null && onChange(next)}
      disabled={disabled}
    >
      <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
        <Base.Label className="pl-1 text-sm text-muted">{label}</Base.Label>
        <Base.Trigger className="flex min-h-11 w-full items-center gap-3 rounded-2xl bg-raised pl-4 pr-3 text-left font-semibold shadow-raised transition-colors hover:bg-press data-[disabled]:pointer-events-none data-[disabled]:opacity-50">
          <Base.Value className="min-w-0 flex-1 truncate" />
          {selected?.aside && <span className="text-[15px] tabular-nums text-muted">{selected.aside}</span>}
          <Base.Icon className="text-muted transition-transform duration-150 data-[popup-open]:rotate-180">
            <Icon name="chevron" />
          </Base.Icon>
        </Base.Trigger>
      </div>
      <Base.Portal>
        <Base.Positioner className="z-50 outline-none" sideOffset={8} align="start" alignItemWithTrigger={false}>
          <Base.Popup className="max-h-[min(22rem,var(--available-height))] min-w-[var(--anchor-width)] max-w-[min(26rem,calc(100vw-2rem))] origin-[var(--transform-origin)] overflow-y-auto rounded-3xl bg-raised p-2 shadow-pop outline-none transition-[transform,opacity] duration-150 ease-out data-[ending-style]:scale-[0.97] data-[starting-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <Base.List>
              {options.map((o) => (
                <Base.Item
                  key={o.value}
                  value={o.value}
                  className="flex min-h-11 cursor-default items-center gap-3 rounded-2xl px-3 py-2 outline-none data-[highlighted]:bg-press"
                >
                  <span className="min-w-0 flex-1">
                    <Base.ItemText className="block font-semibold">{o.label}</Base.ItemText>
                    {o.detail && <span className="block text-sm leading-snug text-muted">{o.detail}</span>}
                  </span>
                  {o.aside && <span className="text-[15px] tabular-nums text-muted">{o.aside}</span>}
                  <span className="w-5">
                    <Base.ItemIndicator>
                      <Icon name="check" />
                    </Base.ItemIndicator>
                  </span>
                </Base.Item>
              ))}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
