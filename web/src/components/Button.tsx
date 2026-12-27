import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "./Icon";

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl font-semibold transition-[transform,background-color,opacity] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";

const LOOKS = {
  primary: "bg-ink px-6 text-page hover:opacity-90",
  soft: "bg-raised px-5 text-ink shadow-raised hover:bg-press",
  quiet: "px-4 text-muted hover:bg-press hover:text-ink",
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  look?: keyof typeof LOOKS;
}

export function Button({ look = "soft", className = "", ...rest }: Props) {
  return <button type="button" className={`${BASE} ${LOOKS[look]} ${className}`} {...rest} />;
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  look?: keyof typeof LOOKS;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, look = "quiet", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={`${BASE} ${LOOKS[look]} w-11 !px-0`}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
});
