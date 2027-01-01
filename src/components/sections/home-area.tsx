"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

const HomeArea = createContext<{ slug: string; choose: (slug: string) => void }>({
  slug: "", choose: () => {},
});

export function HomeAreaProvider({ children }: { children: ReactNode }) {
  const [slug, choose] = useState("");
  return <HomeArea.Provider value={{ slug, choose }}>{children}</HomeArea.Provider>;
}

export const useHomeArea = () => useContext(HomeArea);
