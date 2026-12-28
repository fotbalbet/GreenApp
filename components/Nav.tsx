"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePause } from "@/components/Pause";
import Icon from "@/components/Icon";

const TABS = [["/", "Meciuri", "ball"], ["/top", "Top 15", "chart"], ["/bilete", "Bilete", "ticket"],
  ["/joc", "Joc", "cup"], ["/chat", "Chat", "chat"]] as const;

export default function Nav() {
  const path = usePathname(), paused = usePause();
  // paginile înrudite aprind aceeași filă
  const here = path.startsWith("/meci") ? "/" : ["/banca", "/bankroll", "/simulator"].includes(path) ? "/bilete" : path === "/rezumat" ? "/top" : path;
  return (
    <nav>
      {TABS.filter(([href]) => !paused || href !== "/bilete").map(([href, name, icon]) => (
        <Link key={href} href={href} className={here === href ? "on" : undefined} aria-current={here === href ? "page" : undefined}>
          <Icon name={icon} size={22} />{name}
        </Link>
      ))}
    </nav>
  );
}
