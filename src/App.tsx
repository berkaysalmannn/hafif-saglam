import { useState } from 'react'
import Intro from './components/Intro'
import TabBar from './components/TabBar'
import { useAppliedTheme } from './lib/theme'
import MapScreen from './map/MapScreen'
import SettingsScreen from './screens/SettingsScreen'
import ExercisesScreen from './screens/ExercisesScreen'
import ProgramScreen from './screens/ProgramScreen'
import WelcomeScreen from './screens/WelcomeScreen'
import { useLogs } from './store/logs'
import { useSettings } from './store/settings'
import { useUi } from './store/ui'
import HistoryScreen from './workout/HistoryScreen'
import WorkoutBar from './workout/WorkoutBar'
import WorkoutScreen from './workout/WorkoutScreen'

function ProgramTab() {
  const view = useUi((s) => s.programView)
  const active = useLogs((s) => s.active)
  if (view === 'workout' && active) return <WorkoutScreen workout={active} />
  return view === 'history' ? <HistoryScreen /> : <ProgramScreen />
}

export default function App() {
  const theme = useAppliedTheme()
  const tab = useUi((s) => s.tab)
  const welcomed = useSettings((s) => s.welcomed)
  const [returning] = useState(welcomed)
  if (!welcomed) return <WelcomeScreen />
  return (
    <div className="flex h-full flex-col-reverse lg:flex-row">
      {/* Returning visitors only; right after the welcome screen it would be a repeat. */}
      {returning && <Intro />}
      <TabBar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <main className="relative min-h-0 flex-1 overflow-hidden pt-[var(--safe-top)]">
        {/* The map stays mounted so the 3D scene is not rebuilt on every tab switch. */}
        <div className={tab === 'map' ? 'h-full' : 'hidden'}>
          <MapScreen theme={theme} />
        </div>
        {tab === 'exercises' && <ExercisesScreen />}
        {tab === 'program' && <ProgramTab />}
        {tab === 'settings' && <div className="h-full overflow-y-auto"><SettingsScreen /></div>}
      </main>
      <WorkoutBar />
      </div>
    </div>
  )
}
