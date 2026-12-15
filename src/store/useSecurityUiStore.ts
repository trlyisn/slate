import { create } from 'zustand';

interface SecurityUiStore {
  isLocked: boolean;
  lockSessionId: number;
  bossModeActive: boolean;
  gameDisguiseActive: boolean;
  biometricInFlight: boolean;
  lockNow: () => void;
  unlock: () => void;
  enterBossMode: () => void;
  exitBossMode: () => void;
  enterGameDisguise: () => void;
  exitGameDisguise: () => void;
  setBiometricInFlight: (active: boolean) => void;
}

export const useSecurityUiStore = create<SecurityUiStore>()((set, get) => ({
  isLocked: false,
  lockSessionId: 0,
  bossModeActive: false,
  gameDisguiseActive: false,
  biometricInFlight: false,

  lockNow: () => {
    if (get().isLocked) return;
    set((state) => ({
      isLocked: true,
      bossModeActive: false,
      gameDisguiseActive: false,
      lockSessionId: state.lockSessionId + 1,
    }));
  },

  unlock: () => set({ isLocked: false, gameDisguiseActive: false }),

  enterBossMode: () =>
    set((state) => ({
      bossModeActive: true,
      isLocked: false,
      gameDisguiseActive: false,
      lockSessionId: state.lockSessionId + 1,
    })),

  exitBossMode: () => set({ bossModeActive: false }),

  enterGameDisguise: () => {
    const current = get();
    if (current.gameDisguiseActive && !current.isLocked && !current.bossModeActive) {
      return;
    }
    set((state) => ({
      gameDisguiseActive: true,
      isLocked: false,
      bossModeActive: false,
      lockSessionId: state.lockSessionId + 1,
    }));
  },

  exitGameDisguise: () => set({ gameDisguiseActive: false }),

  setBiometricInFlight: (biometricInFlight) => set({ biometricInFlight }),
}));
