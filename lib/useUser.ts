"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/client";

// undefined = încă se verifică, null = neconectat
export function useUser() {
  const [user, setUser] = useState<{ id: string; email: string } | null | undefined>(undefined);
  useEffect(() => {
    const { data } = sb.auth.onAuthStateChange((_, s) =>
      setUser((old) => !s ? null : old?.id === s.user.id ? old : { id: s.user.id, email: s.user.email ?? "" }));
    return () => data.subscription.unsubscribe();
  }, []);
  return user;
}
