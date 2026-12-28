import Link from "next/link";
import PauseGate from "@/components/Pause";
import Picks from "@/components/Picks";

export default function Page() {
  return (
    <PauseGate message>
      <Link href="/rezumat" className="strip"><span><small>Rezumatul zilei</small><b>Câte au ieșit ieri?</b></span></Link>
      <Picks section="macheta" />
    </PauseGate>
  );
}
