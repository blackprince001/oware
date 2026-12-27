import { useState } from "react";
import { Button } from "./Button";

interface Props {
  code: string;
  look: "primary" | "soft";
  children: string;
}

export function InviteLink({ code, look, children }: Props) {
  const [state, setState] = useState<"idle" | "copied" | "shown">("idle");
  const link = `${window.location.origin}${window.location.pathname}#/room/${code}`;

  const send = async () => {
    try {
      // Phones have a proper share sheet. On a computer, copying is quicker.
      if ("share" in navigator && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "Oware", url: link });
      } else {
        await navigator.clipboard.writeText(link);
        setState("copied");
        window.setTimeout(() => setState("idle"), 2000);
      }
    } catch (error) {
      // Closing the share sheet isn't a failure. Being refused the clipboard is, so show the link.
      if ((error as Error).name !== "AbortError") setState("shown");
    }
  };

  if (state === "shown") {
    return (
      <input
        readOnly
        autoFocus
        aria-label="Link to this game"
        value={link}
        onFocus={(e) => e.target.select()}
        className="min-h-11 w-full rounded-2xl bg-raised px-4 text-[15px] shadow-raised"
      />
    );
  }
  return (
    <Button look={look} onClick={send}>
      <span aria-live="polite">{state === "copied" ? "Link copied" : children}</span>
    </Button>
  );
}
