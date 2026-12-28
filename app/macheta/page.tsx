import Link from "next/link";
import Picks from "@/components/Picks";

export default function Page() {
  return (
    <>
      <Link href="/rezumat" className="strip"><span><small>Rezumatul zilei</small><b>Câte au ieșit ieri?</b></span></Link>
      <Picks section="macheta" />
    </>
  );
}
