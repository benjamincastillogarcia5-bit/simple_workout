import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// Estado de interfaz del entreno en curso. Los datos viven en SQLite.
type UiState = {
  focusId: string | null;
  restEndsAt: number | null;
  // El descanso acaba de terminar y falta cerrar el aviso (no se guarda entre aperturas).
  restDone: boolean;
  setFocus: (id: string | null) => void;
  startRest: (seconds: number) => void;
  adjustRest: (deltaSeconds: number) => void;
  skipRest: () => void;
  endRest: (notify: boolean) => void;
  closeRestDone: () => void;
};

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      focusId: null,
      restEndsAt: null,
      restDone: false,
      setFocus: (focusId) => set({ focusId }),
      startRest: (seconds) => set({ restEndsAt: Date.now() + seconds * 1000, restDone: false }),
      adjustRest: (delta) => set((s) => ({ restEndsAt: s.restEndsAt ? s.restEndsAt + delta * 1000 : null })),
      skipRest: () => set({ restEndsAt: null }),
      endRest: (notify) => set({ restEndsAt: null, restDone: notify }),
      closeRestDone: () => set({ restDone: false }),
    }),
    {
      name: 'simple-workout-ui',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ focusId, restEndsAt }) => ({ focusId, restEndsAt }),
    },
  ),
);
