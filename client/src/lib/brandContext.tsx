import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { BrandVoice } from "@shared/schema";

interface BrandContextValue {
  activeBrandId: number | null;
  activeBrand: BrandVoice | null;
  brands: BrandVoice[];
  setActiveBrandId: (id: number) => void;
  isLoading: boolean;
}

const BrandContext = createContext<BrandContextValue>({
  activeBrandId: null,
  activeBrand: null,
  brands: [],
  setActiveBrandId: () => {},
  isLoading: true,
});

export function BrandProvider({ children }: { children: ReactNode }) {
  const [activeBrandId, setActiveBrandIdState] = useState<number | null>(() => {
    const stored = localStorage.getItem("activeBrandId");
    return stored ? parseInt(stored) : null;
  });

  const { data: brands = [], isLoading } = useQuery<BrandVoice[]>({
    queryKey: ["/api/brands"],
  });

  useEffect(() => {
    if (!isLoading && brands.length > 0 && (!activeBrandId || !brands.find(b => b.id === activeBrandId))) {
      setActiveBrandIdState(brands[0].id);
      localStorage.setItem("activeBrandId", brands[0].id.toString());
    }
  }, [brands, isLoading, activeBrandId]);

  const setActiveBrandId = (id: number) => {
    setActiveBrandIdState(id);
    localStorage.setItem("activeBrandId", id.toString());
  };

  const activeBrand = brands.find(b => b.id === activeBrandId) || null;

  return (
    <BrandContext.Provider value={{ activeBrandId, activeBrand, brands, setActiveBrandId, isLoading }}>
      {children}
    </BrandContext.Provider>
  );
}

export function useBrand() {
  return useContext(BrandContext);
}
