export const environment = {
  production: false,
  apiBaseUrl: '/api',
  wsUrl: '/socket.io',
  features: {
    realtime: false,
    offline: true,
    /** Shows the one-click demo accounts on the sign-in page. Never on in a deployed build. */
    demoLogin: true,
  },
  appName: 'CampusConnect',
  version: '0.1.0',
};