// npm run package: builds the app for the computer it runs on.
require(process.platform === "darwin" ? "./package-mac.cjs" : "./package-win.cjs");
