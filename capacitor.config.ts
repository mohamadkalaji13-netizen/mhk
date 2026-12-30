const config = {
  appId: 'com.starhunter.game',
  appName: 'صائد النجوم',
  webDir: 'dist',
  backgroundColor: '#050814',
  android: {
    allowMixedContent: false,
    backgroundColor: '#050814',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#050814',
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: '#050814',
      style: 'DARK',
    },
  },
};

export default config;
