import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';

import { UserStore, type StoreState } from './user-store';

/**
 * The person's notes, highlights, documents and reading place, kept on this device only.
 * There is no sign-in: nothing is sent to a server. To move them to another device, the
 * Notes screen exports a backup file and imports it there (see backup.ts).
 */
type Account = {
  store: UserStore;
};

const Context = createContext<Account | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const store = useMemo(() => new UserStore(null, 'local'), []);

  useEffect(() => {
    void store.start();
    return () => store.stop();
  }, [store]);

  const value = useMemo<Account>(() => ({ store }), [store]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAccount(): Account {
  const value = useContext(Context);
  if (!value) throw new Error('useAccount must be used inside AccountProvider');
  return value;
}

/** The saved notes, highlights, documents and reading place. Re-renders on every change. */
export function useStoreState(): StoreState {
  const { store } = useAccount();
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}
