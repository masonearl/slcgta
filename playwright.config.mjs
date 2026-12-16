import {defineConfig} from '@playwright/test'
const remote=process.env.SLC_TEST_URL
export default defineConfig({
  testDir:'tests', testMatch:'**/*.spec.mjs',
  timeout:90_000, workers:1,
  use:{
    baseURL:remote||'http://127.0.0.1:4141',
    channel:process.env.SLC_BROWSER||undefined,
    launchOptions:{args:['--enable-unsafe-swiftshader']},
    screenshot:'only-on-failure',
  },
  webServer:remote?undefined:{
    command:'npm run preview -- --host 127.0.0.1 --port 4141 --strictPort',
    url:'http://127.0.0.1:4141'
  }
})
