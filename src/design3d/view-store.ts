import { create } from "zustand"

/** Lets the 3D's own screens switch to the Price view (set by design-view.tsx). */
export const useDesignView = create<{ toPrice: (step?: string) => void }>()(() => ({ toPrice: () => {} }))
