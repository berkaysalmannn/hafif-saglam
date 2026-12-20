import { useUi } from '../store/ui'

const openDialog = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1)

export function canGoBack(): boolean {
  const s = useUi.getState()
  return !!openDialog() || s.tab !== 'map' || !!s.selected
}

/** One step back: dialog, exercise page, tab, then the selected muscle. */
export function goBack() {
  const s = useUi.getState()
  const dialog = openDialog()
  // Dialogs close themselves on "cancel", the same event the Escape key sends.
  if (dialog) {
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
  } else if (s.tab === 'exercises' && s.exerciseId) s.openExercise(null)
  else if (s.tab === 'program' && s.programView !== 'plan') s.setProgramView('plan')
  else if (s.tab !== 'map') s.setTab('map')
  else s.select(null)
}

/**
 * Web: gives the browser's back button the same behaviour. One spare history entry is kept
 * while there is somewhere to go back to.
 */
export function startWebBack() {
  const arm = () => {
    try {
      if (canGoBack() && !history.state?.kas) history.pushState({ kas: true }, '')
    } catch {
      // File viewers on phones can forbid history; the app works without it
    }
  }
  window.addEventListener('popstate', () => {
    if (canGoBack()) goBack()
    arm()
  })
  useUi.subscribe(arm)
}
