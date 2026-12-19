import { App } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { SplashScreen } from '@capacitor/splash-screen'
import { canGoBack, goBack } from './back'

export const isNative = Capacitor.isNativePlatform()

/** Android: the back button steps back through the app and leaves it from the map. */
export function startNative() {
  App.addListener('backButton', () => {
    if (canGoBack()) goBack()
    else App.exitApp()
  })
  // Wait for the first painted frame so the splash never uncovers a blank page.
  requestAnimationFrame(() => requestAnimationFrame(() => SplashScreen.hide()))
}

/** Keeps the status and navigation bar icons readable on the app's own theme. */
export function styleSystemBars(theme: 'light' | 'dark') {
  if (isNative) void SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
}
