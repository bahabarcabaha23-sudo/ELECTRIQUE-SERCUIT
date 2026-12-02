import { useSyncExternalStore } from 'react';
import { residentialStore } from './residentialStore';

export function useResidentialStore() {
  useSyncExternalStore(residentialStore.subscribe, residentialStore.getVersion);
  return residentialStore;
}
