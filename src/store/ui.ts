import { create } from 'zustand'

export type Tab = 'map' | 'exercises' | 'program' | 'settings'
export type CameraView = 'front' | 'back' | 'side'

interface UiState {
  tab: Tab
  selected: string | null
  cameraView: CameraView
  cameraNonce: number
  setTab: (tab: Tab) => void
  select: (id: string | null) => void
  setCameraView: (v: CameraView) => void
}

export const useUi = create<UiState>()((set) => ({
  tab: 'map',
  selected: null,
  cameraView: 'front',
  cameraNonce: 0,
  setTab: (tab) => set({ tab }),
  select: (selected) => set({ selected }),
  setCameraView: (cameraView) => set((s) => ({ cameraView, cameraNonce: s.cameraNonce + 1 })),
}))
