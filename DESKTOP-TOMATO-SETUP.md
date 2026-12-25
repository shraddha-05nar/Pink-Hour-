# PINK HOUR — Desktop Tomato & Cozy Break Cat

This update retains the transparent Electron desktop timer and adds:
- Red tomato with a gentle animation during focus.
- Cozy orange chai cat in a lavender blanket during breaks (transparent cutout
  based on your supplied reference; the original lettering was removed so the
  countdown stays legible). Automatically returns to the tomato for focus.
- Two small upper-right controls. Minus shrinks the character; plus restores
  normal size. The cross hides the widget without stopping your session.
- Regular size 194 × 178 and compact size 126 × 116 logical pixels. Both the
  native window and character shrink; the size is remembered while the app runs.
- The same soft completion bell, configured break duration, auto-cycle,
  task/category/hashtags and existing analytics.

## Update an existing desktop installation

1. Stop PINK HOUR desktop mode and back up/commit local changes.
2. Extract this ZIP at your existing Pink Hour project root. Replace the included
   desktop files, public/pink-app.js, and tests/pomodoro.spec.js. Keep your
   existing .env, package.json, package-lock.json and Supabase project.
3. Run:

       npm run desktop

If you have not installed desktop mode previously, first run:

       npm install -D electron
       npm pkg set "scripts.desktop=node desktop/launch.cjs"

The launcher opens its own local Vite server on 127.0.0.1:4177. The normal
npm run dev workflow is unchanged and will not open a native desktop widget.

## Use

- Start a focus timer in the desktop app and minimize the main dashboard.
- Drag the body of the tomato or the cat to move it. Right-click either timer
  face for pause, resume, end, size toggle, and hide. Double-click the timer
  face to open the dashboard.
- Click the small minus or plus button near the upper right to change size.
- Click × to hide the widget. Timer, recording and automatic cycling continue.
  Restore the dashboard from the taskbar, navigate to Focus Timer, and click
  Show widget to reopen it. The widget remains hidden across automatic
  transitions until reopened.
- If auto-cycle is enabled, the configured break switches to the cozy cat;
  when the break ends the tomato returns with the same topic.
- Ending the session or natural completion with auto-cycle disabled hides it.

## Important limitations

- This is a desktop development-mode integration, not an installed Windows EXE.
  Run the app using npm run desktop. Stay-on-top depends on OS rules; exclusive
  full-screen and secure screens may still cover it.
- Electron uses a separate storage partition from your usual browser. If your
  existing Supabase configuration is present, sign in inside the desktop app to
  load the cloud workspace. Run only one active timer at a time (browser OR
  desktop) to avoid syncing conflicts. For local-only data, use the existing
  JSON export/import backup controls.
- The Vite localhost URL may need to be added to Supabase's allowed password
  recovery redirects if you use password recovery in the desktop app.
- This update doesn't change GitHub or the deployed website.

## Tests

Run the new desktop state, resize and renderer unit tests:

    node --test desktop/state.test.cjs desktop/widget-renderer.test.cjs

If Playwright is installed, start the usual local Vite development server in
one terminal:

    npm run dev -- --host 127.0.0.1 --port 5173 --strictPort

Then in a second terminal:

    npx playwright test tests/pomodoro.spec.js --project=chromium

The 9 Playwright scenarios mock the native IPC boundary, exercising the real
browser timer for synchronization, pause/resume, hide/reopen, automatic cycle,
stop, completion history, chime dispatch and the widget preference.

## Verification

All JavaScript passed Node syntax checks. All 10 native state/renderer unit tests
passed (including size/position clamping, focus-to-break character transitions,
compact control toggle, hide/resize forwarding, pause, and transparent PNG
format). The actual Electron desktop window, dragging, audible bell and browser
Playwright tests still need local verification; those native operations could
not be run in the preparation environment.

## Manual desktop checks

- Start the timer, minimize the dashboard, drag the tomato. Press minus and plus.
- Click × and check the dashboard countdown continues; use Show widget to reopen.
- With auto-cycle enabled and temporarily one-minute focus/break intervals,
  confirm tomato → cozy cat → tomato with the correct countdowns and same task.
- End the cycle and confirm that the widget disappears and session history
  remains recorded.
