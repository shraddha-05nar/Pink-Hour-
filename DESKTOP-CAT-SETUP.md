# PINK HOUR — Cat Pomodoro widget and Windows drag fix

This replaces the tomato with the same cozy chai-drinking cat for both focus
and break time. The cat remains transparent and gently sways during focus,
while its timer changes between FOCUS, BREAK and PAUSED. Auto-cycle, soft bell,
task preservation, analytics, compact size and close controls are unchanged.

## Update

1. Fully quit the running desktop app. (Right-click the widget's countdown and
   select Quit PINK HOUR, or close the terminal running it.)
2. Back up or commit local changes.
3. Extract this ZIP into the existing Pink Hour project root, replacing the
   included desktop files, public/pink-app.js and tests/pomodoro.spec.js.
   Preserve package.json, package-lock.json and .env.
4. Run:

       npm run desktop

If desktop mode is not installed yet:

       npm install -D electron
       npm pkg set "scripts.desktop=node desktop/launch.cjs"

## Move the cat

- Grab the cat's blanket, ear, or other illustrated area with the left mouse
  button, hold, and drag it to the desired position. Release to place it.
- Do not drag the countdown face or the − / + / × buttons; those are controls.
- This update removes CSS app-region: drag. Pointer capture sends the movement
  to the trusted Electron main process, which moves the actual native window
  using Electron's DPI-scaled global mouse coordinates.
- If dragging is still affected by your OS, right-click the countdown and
  select **Move widget to** → top left, top right, bottom left, bottom right or
  center. This calls native window positioning directly.
- × hides the cat without stopping the timer. Show widget in the dashboard
  brings it back. − / + switch between compact and normal sizes.
- Double-click the countdown to open the dashboard. Right-click for timer controls.

## Notes

- Launch with npm run desktop rather than npm run dev; the browser version
  cannot produce the native widget. The desktop launcher runs locally on port
  4177. This update does not modify the live website or GitHub.
- Desktop and browser storage are separate. If you use Supabase, sign in
  inside the desktop app; avoid running two simultaneous timers. Existing
  export/import can transfer local-only data.
- Always-on-top and native positioning are subject to operating-system rules
  (especially exclusive fullscreen, secure screens, and Wayland/Linux).
  This update is intended for Windows.
- No native executable installer is included; this is the existing Electron
  development-mode app.

## Testing

Run:

    node --test desktop/state.test.cjs desktop/widget-renderer.test.cjs desktop/native-drag.test.cjs

All 20 unit / mocked native IPC tests passed during preparation. They cover
state validation, resizing, cursor offset movement, negative-coordinate
monitors, edge clamping, focus and break appearance, captured-pointer movement,
cancellation, ignored control clicks, native setPosition calls, untrusted IPC
rejection and the fallback move menu. The renderer and app files also passed
JavaScript syntax checks.

The original nine Playwright browser tests remain included. To run them with
Playwright installed, start the normal Vite server and use:

    npx playwright test tests/pomodoro.spec.js --project=chromium

A real Windows Electron desktop was not available during preparation. Please
verify real drag, resize, appearance, and bell behavior on your computer.
