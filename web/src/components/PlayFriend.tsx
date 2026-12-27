import { useState } from "react";
import { useHashRoute } from "../hooks/useHashRoute";
import { openRoom } from "../lib/rooms";
import { Button } from "./Button";

export function PlayFriend({ look }: { look?: "primary" | "soft" }) {
  const [, navigate] = useHashRoute();
  const [state, setState] = useState<"idle" | "opening" | "failed">("idle");

  const open = async () => {
    setState("opening");
    try {
      const { code } = await openRoom();
      navigate(`/room/${code}`);
    } catch {
      setState("failed");
    }
  };

  return (
    <Button look={look} disabled={state === "opening"} onClick={open}>
      {state === "failed" ? "Couldn't start. Try again" : "Play a friend"}
    </Button>
  );
}
