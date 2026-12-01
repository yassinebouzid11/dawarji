import path from 'node:path';

declare const browser: any;

const appPackage = 'com.dawarji.transporteur';
const appActivity = '.MainActivity';

export const config = {
  runner: 'local',
  specs: [
    './test/specs/login.spec.ts',
    './test/specs/commande-flow.spec.ts',
    './test/specs/vente.spec.ts',
    './test/specs/depense.spec.ts',
    './test/specs/logout.spec.ts'
  ],
  maxInstances: 1,
  capabilities: [{
    platformName: 'Android',
    'appium:deviceName': process.env.APPIUM_DEVICE_NAME || 'Android device',
    'appium:udid': process.env.APPIUM_UDID || 'PF9TFEAQDES8EU6P',
    'appium:platformVersion': process.env.APPIUM_PLATFORM_VERSION || '14',
    'appium:automationName': 'UiAutomator2',
    'appium:autoGrantPermissions': true,
    'appium:noReset': true,
    'appium:ignoreHiddenApiPolicyError': true,
    'appium:appPackage': appPackage,
    'appium:appActivity': appActivity,
    'appium:appWaitActivity': appActivity,
  }],
  logLevel: 'info',
  bail: 0,
  baseUrl: 'http://127.0.0.1:4723',
  services: [['appium', { args: { address: '127.0.0.1', port: 4723 } }]],
  framework: 'mocha',
  mochaOpts: {
    ui: 'bdd',
    timeout: 600000,
  },
  reporters: [['allure', { outputDir: 'allure-results', disableWebdriverStepsReporting: false, disableMochaHooks: false }]],
  before: async function () {
    await browser.setTimeout({ 'implicit': 10000 });
  },
  afterTest: async function (test: any) {
    if (test.passed) {
      await browser.takeScreenshot();
    }
  },
} as const;
