# Dawarji Mobile Automation

This project sets up WebdriverIO with Appium and Allure for automated tests against the Dawarji mobile app.

## Prerequisites
- Node.js and npm
- Android emulator or a real Android device
- ADB available in PATH
- Appium server and the UiAutomator2 driver installed
- A built Android APK from the mobile app

## Install
```bash
cd mobile-app-automation
npm install
npx appium driver install uiautomator2
```

## Start an Android device
1. Start an Android emulator from Android Studio, or connect a real device.
2. Verify it is visible:
```bash
adb devices
```
3. If the emulator is missing, create one first in Android Studio.

## Build the APK
From the mobile app folder:
```bash
cd ../mobile-app
npx expo prebuild
cd android
./gradlew assembleDebug
```

## Run tests
```bash
cd ../mobile-app-automation
npx wdio run wdio.conf.ts

## run specifique spec```

npx wdio run wdio.conf.ts --spec test/specs/name.spec.ts

## Generate Allure report
```bash
npx allure generate allure-results --clean -o allure-report
npx allure open allure-report
```
