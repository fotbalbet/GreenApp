import PauseGate from "@/components/Pause";
import Picks from "@/components/Picks";

export default function Page() {
  return <PauseGate message><Picks section="live" /></PauseGate>;
}
