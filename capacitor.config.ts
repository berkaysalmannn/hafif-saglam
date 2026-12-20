import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  // The Play Store ties an app to this id for good. Change it only before the first upload.
  appId: 'com.gridfoxstudio.muscledex',
  appName: 'MuscleDex',
  webDir: 'dist',
  backgroundColor: '#08090a',
  plugins: {
    SplashScreen: { launchAutoHide: false, backgroundColor: '#08090a' },
  },
}

export default config
