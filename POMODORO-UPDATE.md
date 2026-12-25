# PINK HOUR · Floating Pomodoro update

This is a small drop-in patch for the existing shraddha-05nar/Pink-Hour- React/Vite project. It is based on the public main version whose original public/pink-app.js blob is f8a8386d8579ac91a085fdeea646642353a925dc.

## Install

1. Back up or commit your current work first, especially if you have local changes to public/pink-app.js.
2. Extract this ZIP in your PINK HOUR project root. Replace the old public/pink-app.js with the included file, and copy tests/pomodoro.spec.js into your tests folder. This patch does not change package.json, package-lock.json, Supabase settings, or any of your existing tests. If the timer file has changed since this patch was made, merge the timer block instead of blindly overwriting your changes.
3. Run npm run dev. Open Focus Timer, select your task, then press Start.

## What's included

- A small tomato timer with a gently animated tomato (honors reduced-motion preferences).
- Native Document Picture-in-Picture where supported: the mini timer opens on Start and stays above other tabs/windows. Move it using the browser's PiP title bar.
- Draggable in-page fallback for browsers without Document Picture-in-Picture or when it is blocked. Drag the PINK HOUR header, or hide it with ×. Use Open mini timer to reopen it. The fallback stays within the PINK HOUR tab, not above other tabs.
- Shared countdown, focus/break label, topic, progress, pause/resume and end controls. No second independent timer.
- Optional automatic repeating focus → break → focus using the configured minutes in Settings, retaining the same task/category/hashtags.
- A quiet completion bell (short synthetic sine-wave bell) with a checkbox to disable sound. The user's Start gesture unlocks Web Audio. Browser/OS audio restrictions and mute settings still apply.
- The auto-cycle defaults off; floating timer and soft bell default on. Preferences are stored with existing settings.
- Existing sessions and analytics remain in their current format. When a sleeping/throttled tab wakes up, it completes the existing session at its intended end and starts the next phase when it gets CPU time; it does not fabricate unseen cycles.
- Closing PINK HOUR closes native PiP. PiP may not open automatically after a page reload or a browser permission block; use Open mini timer.

## Automated tests

Install Playwright if you haven't already:

    npm init playwright@latest

If prompted, choose JavaScript and tests. Start the Vite development server in your first terminal:

    npm run dev -- --host 127.0.0.1 --port 5173 --strictPort

Then use a second terminal:

    npx playwright test tests/pomodoro.spec.js --project=chromium
    npx playwright show-report

If your generated config has no chromium project, omit --project=chromium. The spec assumes Vite is on http://127.0.0.1:5173 (override via PINK_HOUR_TEST_URL). Use a local/disposable environment rather than a production account. Each test uses fresh browser storage and dummy task data and disables real PiP for repeatability.

The 9 Playwright scenarios cover widget synchronization, pause/resume, dragging, navigation, focus completion, automatic break and next focus with topic preservation, hide/reopen, disabling the widget, and bell enable/disable (Web Audio spy). Native PiP and audible quality also require a manual check.

## Manual desktop checks

- In a current Chromium browser that supports Document Picture-in-Picture, click Start and switch to another tab. Move the mini window using its browser title bar and confirm the clock keeps updating.
- Check focus duration and break duration in Settings; set both to one minute temporarily; enable automatic alternation and select a task. Confirm focus → break → focus while the task stays the same and history records each completed session once.
- Pause/resume from the mini window, end the cycle, close and reopen the mini window, and verify all controls sync with the main page.
- Listen to the completion bell at normal system volume and confirm the muted option is silent.
- Try a different browser and confirm the draggable in-page fallback.

## Verification performed while preparing this patch

The updated JavaScript and Playwright spec passed node --check. A deterministic timer smoke test passed start/pause/resume, completion recording, bell dispatch, configured focus/break/focus cycle, topic retention, no extra elapsed time, stop-cycle behaviour, and countdown formatting. Full browser execution was blocked because the environment's Chromium executable was missing. The nine Playwright scenarios and the native PiP/audio behaviour still require local verification.
