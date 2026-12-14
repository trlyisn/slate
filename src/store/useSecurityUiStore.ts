import { create } from 'zustand';

interface SecurityUiStore {
  isLocked: boolean;
  lockSessionId: number;
  bossModeActive: boolean;
  biometricInFlight: boolean;
  lockNow: () => void;
  unlock: () => void;
  enterBossMode: () => void;
  exitBossMode: () => void;
  setBiometricInFlight: (active: boolean) => void;
}

export const useSecurityUiStore = create<SecurityUiStore>()((set, get) => ({
  isLocked: false,
  lockSessionId: 0,
  bossModeActive: false,
  biometricInFlight: false,

  lockNow: () => {
    if (get().isLocked) return;
    set((state) => ({
      isLocked: true,
      bossModeActive: false,
      lockSessionId: state.lockSessionId + 1,
    }));
  },

  unlock: () => set({ isLocked: false }),

  enterBossMode: () =>
    set((state) => ({
      bossModeActive: true,
      isLocked: false,
      lockSessionId: state.lockSessionId + 1,
    })),

  exitBossMode: () => set({ bossModeActive: false }),

  setBiometricInFlight: (biometricInFlight) => set({ biometricInFlight }),
}));
