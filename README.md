# Staffique mobile app (Android)

The app for Employees and Managers. It uses the same HRMS API as the website.

What it does:
- Sign in (Employee and Manager; also Admin and HR, for their own attendance and leave)
- Home: today's attendance, leave balances, recent requests
- Check in and check out with face and location (same face check as the website)
- My attendance by month
- My leave: apply, cancel
- My payslips (share or save as PDF)
- HR Assistant (when AI is on for the company)
- Notifications and announcements
- Managers: approve or reject their team's leave

## Server address

The app talks to `http://<PC address>:5037`. The default is `http://192.168.1.153:5037`.
On the sign-in screen, tap **Change server** to set another address and test it.

On the PC that runs the API:
1. In Visual Studio, pick the start option **phone-wifi**, then start the API.
   It listens on the Wi-Fi network on port 5037 (and on https://localhost:7271 as before).
2. Let port 5037 through the Windows firewall once. Run this in PowerShell **as administrator**:
   `New-NetFirewallRule -DisplayName "HRMS API 5037" -Direction Inbound -Protocol TCP -LocalPort 5037 -Action Allow -Profile Private`
3. The phone and the PC must be on the same Wi-Fi.

Plain http is for testing only. For real use, put the API on a server with https and set that address in the app.

## Build the APK

Needs Node, Android Studio (its SDK and Java), and the HrSystem_Repo folder next to this one
(the face check files are copied from it).

```
npm install --legacy-peer-deps
npm run prebuild
npm run apk
```

`npm run apk` sets Java, the Android SDK and Gradle's folder for you (see `scripts/build-apk.js`).
The APK is copied to `Staffique.apk` in this folder.

If the build stops with "Filename longer than 260 characters", the folder path is too long for Windows.
Copy this folder to a short path (for example `D:\hrapp`) and build there.

The APK is signed with the debug key, so it is for testing. For the Play Store, make a release key first.
