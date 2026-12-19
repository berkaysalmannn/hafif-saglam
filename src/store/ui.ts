import { create } from 'zustand'
import { todayIndex } from '../lib/week'

export type Tab = 'map' | 'exercises' | 'program' | 'settings'
export type CameraView = 'front' | 'back'

interface UiState {
  tab: Tab
  selected: string | null
  cameraView: CameraView
  cameraNonce: number
  exerciseId: string | null
  /** Tab to go back to when an exercise opened from elsewhere is closed. */
  returnTab: Tab | null
  /** Open day on the program screen, Monday = 0. */
  programDay: number
  setProgramDay: (day: number) => void
  openExercise: (id: string | null) => void
  setTab: (tab: Tab) => void
  select: (id: string | null) => void
  setCameraView: (v: CameraView) => void
}

export const useUi = create<UiState>()((set) => ({
  tab: 'map',
  selected: null,
  cameraView: 'front',
  cameraNonce: 0,
  exerciseId: null,
  returnTab: null,
  programDay: todayIndex(),
  setProgramDay: (programDay) => set({ programDay }),
  openExercise: (exerciseId) => 
    set((s) =>
      exerciseId
        ? { exerciseId, tab: 'exercises', returnTab: s.tab === 'exercises' ? s.returnTab : s.tab }
        : { exerciseId, tab: s.returnTab ?? s.tab, returnTab: null },
    ),
  setTab: (tab) => set({ tab, returnTab: null }),
  select: (selected) => set({ selected }),
  setCameraView: (cameraView) => set((s) => ({ cameraView, cameraNonce: s.cameraNonce + 1 })),
}))
