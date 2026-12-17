# Chrome Password Vault

This unpacked desktop Chrome prototype creates, unlocks, and locks a local encrypted vault. **Use dummy credentials only.** Website entries, autofill and encrypted backups are not implemented. Uninstalling the extension can remove the local vault; there is no master passphrase recovery.

## Build and load

Use Node.js 22.13+ within the Node 22 release line and Chrome 120+.

```sh
npm ci
npm run build
```

Open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select the project's `dist` folder. Open **Chrome Password Vault (Prototype)** from the Chrome extensions menu. After rebuilding, reload the extension from `chrome://extensions`. There is no HTTP server and no environment configuration.

## Checks

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```
