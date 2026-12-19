import TabBar from './components/TabBar'
import { useAppliedTheme } from './lib/theme'
import MapScreen from './map/MapScreen'
import SettingsScreen from './screens/SettingsScreen'
import ExercisesScreen from './screens/ExercisesScreen'
import ProgramScreen from './screens/ProgramScreen'
import { useUi } from './store/ui'

export default function App() {
  const theme = useAppliedTheme()
  const tab = useUi((s) => s.tab)
  return (
    <div className="flex h-full flex-col-reverse lg:flex-row">
      <TabBar />
      <main className="relative min-h-0 flex-1 overflow-hidden pt-[var(--safe-top)]">
        {/* The map stays mounted so the 3D scene is not rebuilt on every tab switch. */}
        <div className={tab === 'map' ? 'h-full' : 'hidden'}>
          <MapScreen theme={theme} />
        </div>
        {tab === 'exercises' && <ExercisesScreen />}
        {tab === 'program' && <ProgramScreen />}
        {tab === 'settings' && <div className="h-full overflow-y-auto"><SettingsScreen /></div>}
      </main>
    </div>
  )
}
