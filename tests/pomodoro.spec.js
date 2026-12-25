import { test, expect } from '@playwright/test';

// Run against the local Vite server, not a production workspace.
// Disable native PiP so these tests work cross-browser and in headless CI.
const appUrl = process.env.PINK_HOUR_TEST_URL || 'http://127.0.0.1:5173';
const mini = page => page.locator('#pink-mini-timer');
const snapshot = page => page.evaluate(() => window.pinkApp.snapshot());

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'documentPictureInPicture', { configurable: true, value: undefined });
  });
  await page.clock.install();
  await page.goto(appUrl);
  await page.waitForFunction(() => window.pinkApp?.snapshot);
  await page.evaluate(() => {
    const state = window.pinkApp.snapshot();
    state.settings = { ...state.settings, focus: 1, break: 1, autoCycle: false, floatingTimer: true, softChime: false };
    state.tasks = [{
      id: 'testing-task', title: 'Machine learning revision', date: new Date().toISOString().slice(0,10),
      category: state.categories[0].id, priority: 'Medium', estimate: 2, tags: ['ml'], start: '', end: ''
    }];
    state.timer = null;
    state.sessions = [];
    window.pinkApp.replace(state);
  });
  await page.locator('button[title="Focus Timer"]').click();
  await page.locator('#pomodoro-task').selectOption('testing-task');
});

test('start creates the tomato widget and synchronizes its clock', async ({ page }) => {
  await page.locator('#pomodoro-start').click();
  await expect(mini(page)).toBeVisible();
  await expect(mini(page).locator('.mini-topic')).toHaveText('Machine learning revision');
  await page.clock.fastForward(1000);
  await expect(mini(page).locator('.mini-clock')).toHaveText(await page.locator('#clock').textContent());
});

test('pause and resume from mini timer controls the main timer', async ({ page }) => {
  await page.locator('#pomodoro-start').click();
  await mini(page).locator('[data-mini-pause]').click();
  await expect(page.locator('#pomodoro-start')).toHaveText('Resume');
  await expect(mini(page)).toHaveAttribute('data-running','false');
  const frozen = await mini(page).locator('.mini-clock').textContent();
  await page.clock.fastForward(5000);
  await expect(mini(page).locator('.mini-clock')).toHaveText(frozen);
  await mini(page).locator('[data-mini-pause]').click();
  await expect(page.locator('#pomodoro-start')).toHaveText('Pause');
  await expect(mini(page)).toHaveAttribute('data-running','true');
});

test('draggable fallback remains visible while navigating within PINK HOUR', async ({ page }) => {
  await page.locator('#pomodoro-start').click();
  const grip = mini(page).locator('[data-mini-drag]');
  const before = await mini(page).boundingBox();
  const pos = await grip.boundingBox();
  await page.mouse.move(pos.x+20,pos.y+10);
  await page.mouse.down();
  await page.mouse.move(pos.x-70,pos.y-55,{steps:10});
  await page.mouse.up();
  const after = await mini(page).boundingBox();
  expect(after.x).toBeLessThan(before.x);
  expect(after.y).toBeLessThan(before.y);
  await page.locator('button[title="My Tasks"]').click();
  await expect(mini(page)).toBeVisible();
});

test('natural completion without auto-cycle records one focus session', async ({ page }) => {
  await page.locator('#pomodoro-start').click();
  await page.clock.fastForward(61000);
  await expect(mini(page)).toBeHidden();
  const state=await snapshot(page);
  expect(state.timer).toBeNull();
  expect(state.sessions).toHaveLength(1);
  expect(state.sessions[0]).toMatchObject({mode:'focus',completed:true,activeMs:60000});
});

test('auto-cycle records focus, starts configured break, and keeps topic on next focus', async ({ page }) => {
  await page.evaluate(() => {
    const state=window.pinkApp.snapshot();state.settings.break=2;window.pinkApp.replace(state);
  });
  await page.locator('#pomodoro-task').selectOption('testing-task');
  await page.locator('#pomodoro-auto').check();
  await page.locator('#pomodoro-start').click();
  await page.clock.fastForward(61000);
  await expect(mini(page)).toHaveAttribute('data-mode','break');
  let state=await snapshot(page);
  expect(state.sessions).toHaveLength(1);
  expect(state.sessions[0]).toMatchObject({mode:'focus',completed:true,activeMs:60000});
  expect(state.timer).toMatchObject({mode:'break',taskId:'testing-task',target:120000});
  await page.clock.fastForward(121000);
  await expect(mini(page)).toHaveAttribute('data-mode','focus');
  state=await snapshot(page);
  expect(state.sessions).toHaveLength(2);
  expect(state.sessions[1]).toMatchObject({mode:'break',completed:true,activeMs:120000});
  expect(state.timer).toMatchObject({mode:'focus',taskId:'testing-task',taskTitle:'Machine learning revision',target:60000,tags:['ml']});
  await mini(page).locator('[data-mini-end]').click();
  await expect(mini(page)).toBeHidden();
  await page.clock.fastForward(130000);
  expect((await snapshot(page)).timer).toBeNull();
});

test('widget can be hidden and reopened while a timer continues', async ({ page }) => {
  await page.locator('#pomodoro-start').click();
  await mini(page).locator('[data-mini-hide]').click();
  await expect(mini(page)).toBeHidden();
  expect((await snapshot(page)).timer.running).toBe(true);
  await page.getByRole('button',{name:'Open mini timer ↗'}).click();
  await expect(mini(page)).toBeVisible();
});

test('turning off the widget does not turn off the timer', async ({ page }) => {
  await page.locator('#pomodoro-float').uncheck();
  await page.locator('#pomodoro-start').click();
  await expect(mini(page)).toBeHidden();
  expect((await snapshot(page)).timer.running).toBe(true);
});

test('soft bell is triggered at completion when enabled', async ({ page }) => {
  // Spy on Web Audio operations without audible playback in CI.
  await page.evaluate(() => {
    window.__pinkBellCalls=0;
    window.AudioContext=class {
      state='running'; currentTime=0; destination={};
      createOscillator() {
        return { frequency:{value:0}, type:'sine', connect(){}, disconnect(){},
          start(){window.__pinkBellCalls++}, stop(){}, onended:null };
      }
      createGain() {
        return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};
      }
    };
  });
  await page.locator('#pomodoro-chime').check();
  await page.locator('#pomodoro-start').click();
  await page.clock.fastForward(61000);
  expect(await page.evaluate(()=>window.__pinkBellCalls)).toBeGreaterThan(0);
});

test('completion remains silent with soft bell disabled', async ({ page }) => {
  await page.evaluate(() => {
    window.__pinkBellCalls=0;
    window.AudioContext=class {
      constructor(){window.__pinkBellCalls++}
    };
  });
  await page.locator('#pomodoro-start').click();
  await page.clock.fastForward(61000);
  expect(await page.evaluate(()=>window.__pinkBellCalls)).toBe(0);
  expect((await snapshot(page)).sessions[0].completed).toBe(true);
});
