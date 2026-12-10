# NEO Phone (Beta)

NEO Phone is a separate Android companion inspired by the breadth of phone-agent features in Mika. It uses NEO branding and is developed as an independent phone app; it does not replace the Windows NEO desktop app.

## What it can do

The app includes model-provider setup, chat and voice interaction, phone-screen assistance, app and web tasks, local files and media tools, a Python/Node workspace, memory and skills, plugins/MCP connections, notifications, and optional phone actions. Android controls depend on the permissions and helper services you enable. NEO does not silently gain access to phone content.

AI reasoning uses the model provider you configure. Voice recognition has an on-device option. This does not mean the app includes an offline general-purpose reasoning model: cloud providers need internet, and local model reasoning needs a compatible model endpoint you configure. NEO Phone works independently from the Windows app today; direct PC pairing is not included yet.

## Install for a normal user

1. Open the repository's **Actions** page and run **NEO Android phone app** (or download the artifact from a completed run).
2. Download the `neo-phone-debug` artifact, extract the ZIP, and open `app-debug.apk` on your Android phone.
3. Approve Android's one-time prompt to install an app from your browser or file manager, then open **NEO (Beta)**.
4. Follow the setup screens to add your AI provider. Phone-control permissions are optional and can be enabled later.

The APK produced by this workflow is a debug build for testing. A signed release APK and Play Store release are not published yet. Never install an APK from an untrusted source.

## Android support

The app package supports Android 10 and newer. Basic app areas are available from Android 10; operating other apps through Android accessibility features requires Android 12 or newer, and Android 14 or newer is recommended for the broadest phone-operation support. A few advanced sandbox/voice components are limited to 64-bit ARM phones.

## Build from source

Install JDK 17 and Android SDK platform/build tools 36, then from `neo-mobile/` run:

```powershell
.\gradlew.bat :core:test :app:testDebugUnitTest :app:assembleDebug
```

The APK is written to `neo-mobile/app/build/outputs/apk/debug/app-debug.apk`.

## Privacy and permissions

Provider keys and conversation history are stored by the app on the phone; NEO does not run an assistant backend server. Requests sent to an AI provider go to the provider you choose. Phone access (screen, microphone, notifications, calls, and files) is permission-based. Bug reports are opened as a draft in GitHub; the user decides whether to submit them. Do not include API keys, passwords, private messages, or sensitive screenshots in feedback.

## Upstream licensing

NEO Phone incorporates and adapts code from [Mika](https://github.com/wangzan101/Mika), by Wang Zan, under the Apache License 2.0. The upstream license and notices are retained in this folder. NEO branding and modifications are by JSPARKS. Keep the upstream license and notice when redistributing the app.
