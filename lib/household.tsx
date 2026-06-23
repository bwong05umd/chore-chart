import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { Household } from '@/types';

type HouseholdContextValue = {
  household: Household | null;
  householdId: string | null;
  loading: boolean;
  refresh: () => Promise<void>;
};

const HouseholdContext = createContext<HouseholdContextValue | undefined>(undefined);

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [household, setHousehold] = useState<Household | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setHousehold(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    // The first household this user belongs to (MVP: one house per user).
    const { data, error } = await supabase
      .from('household_members')
      .select('households(*)')
      .eq('user_id', user.id)
      .order('joined_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      setHousehold(null);
    } else {
      setHousehold((data?.households as Household | null) ?? null);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo<HouseholdContextValue>(
    () => ({
      household,
      householdId: household?.id ?? null,
      loading,
      refresh: load,
    }),
    [household, loading, load]
  );

  return <HouseholdContext.Provider value={value}>{children}</HouseholdContext.Provider>;
}

export function useHousehold(): HouseholdContextValue {
  const ctx = useContext(HouseholdContext);
  if (!ctx) throw new Error('useHousehold must be used within HouseholdProvider');
  return ctx;
}
