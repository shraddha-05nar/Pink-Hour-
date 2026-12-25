import { test, expect } from '@playwright/test';

const appURL=process.env.PINK_HOUR_TEST_URL||'http://127.0.0.1:5173';
const snapshot=page=>page.evaluate(()=>window.pinkApp.snapshot());
const bridgeState=page=>page.evaluate(()=>window.__pinkDesktopState);
const bridgeCommand=(page,command)=>page.evaluate(command=>window.__pinkDesktopCommand(command),command);

test.beforeEach(async({page})=>{
  // Mock only native IPC; the existing application timer, DOM and storage run
  // normally. Real OS positioning and transparency require the desktop check.
  await page.addInitScript(()=>{
    window.pinkDesktop={
      updateTimer(state){window.__pinkDesktopState=state},
      onCommand(callback){window.__pinkDesktopCommand=callback},
    };
  });
  await page.clock.install();
  await page.goto(appURL);
  await page.waitForFunction(()=>window.pinkApp?.snapshot);
  await page.evaluate(()=>{
    const state=window.pinkApp.snapshot();
    state.settings={...state.settings,focus:1,break:2,autoCycle:false,softChime:false,floatingTimer:true};
    state.sessions=[];state.timer=null;
    state.tasks=[{id:'task1',title:'Machine learning revision',date:new Date().toISOString().slice(0,10),category:state.categories[0].id,priority:'Medium',estimate:2,tags:['ml'],start:'',end:''}];
    window.pinkApp.replace(state);
  });
  await page.locator('button[title="Focus Timer"]').click();
  await page.locator('#pomodoro-task').selectOption('task1');
});

test('start sends the existing timer to the desktop tomato, without a browser card',async({page})=>{
  await page.locator('#pomodoro-start').click();
  await expect.poll(()=>bridgeState(page)).toMatchObject({active:true,visible:true,mode:'focus',running:true,topic:'Machine learning revision'});
  await expect(page.locator('#pink-mini-timer')).toHaveCount(0);
});

test('desktop and main countdown use the same underlying clock',async({page})=>{
  await page.locator('#pomodoro-start').click();
  await page.clock.fastForward(11000);
  const state=await bridgeState(page);
  const text=await page.locator('#clock').textContent();
  expect(state.left).toBe(Number(text.split(':')[0])*60+Number(text.split(':')[1]));
});

test('native pause and resume commands update the main timer',async({page})=>{
  await page.locator('#pomodoro-start').click();
  await bridgeCommand(page,'pause-resume');
  await expect(page.locator('#pomodoro-start')).toHaveText('Resume');
  const frozen=(await bridgeState(page)).left;
  await page.clock.fastForward(5000);
  expect((await bridgeState(page)).left).toBe(frozen);
  await bridgeCommand(page,'pause-resume');
  await expect(page.locator('#pomodoro-start')).toHaveText('Pause');
  expect((await bridgeState(page)).running).toBe(true);
});

test('native tomato can be hidden and shown without stopping the timer',async({page})=>{
  await page.locator('#pomodoro-start').click();
  await bridgeCommand(page,'hide');
  expect((await bridgeState(page)).visible).toBe(false);
  expect((await snapshot(page)).timer.running).toBe(true);
  await page.getByRole('button',{name:'Show widget'}).click();
  expect((await bridgeState(page)).visible).toBe(true);
});

test('automatic break uses the configured duration and preserves the same task',async({page})=>{
  await page.locator('#pomodoro-auto').check();
  await page.locator('#pomodoro-start').click();
  await page.clock.fastForward(61000);
  let state=await snapshot(page);
  expect(state.sessions[0]).toMatchObject({mode:'focus',activeMs:60000,completed:true});
  expect(state.timer).toMatchObject({mode:'break',target:120000,taskId:'task1'});
  expect((await bridgeState(page)).mode).toBe('break');
  await page.clock.fastForward(121000);
  state=await snapshot(page);
  expect(state.sessions[1]).toMatchObject({mode:'break',activeMs:120000,completed:true});
  expect(state.timer).toMatchObject({mode:'focus',target:60000,taskId:'task1',taskTitle:'Machine learning revision',tags:['ml']});
  expect((await bridgeState(page)).mode).toBe('focus');
});

test('desktop End stops the repeating cycle and hides the tomato',async({page})=>{
  await page.locator('#pomodoro-auto').check();
  await page.locator('#pomodoro-start').click();
  await page.clock.fastForward(2000);
  await bridgeCommand(page,'end');
  expect((await snapshot(page)).timer).toBeNull();
  expect(await bridgeState(page)).toMatchObject({active:false,visible:false});
  await page.clock.fastForward(180000);
  expect((await snapshot(page)).timer).toBeNull();
});

test('natural completion with automatic cycle off hides the tomato and records one session',async({page})=>{
  await page.locator('#pomodoro-start').click();
  await page.clock.fastForward(61000);
  const state=await snapshot(page);
  expect(state.timer).toBeNull();
  expect(state.sessions).toHaveLength(1);
  expect(state.sessions[0]).toMatchObject({mode:'focus',activeMs:60000,completed:true});
  expect(await bridgeState(page)).toMatchObject({active:false,visible:false});
});

test('completion bell obeys the enabled preference',async({page})=>{
  await page.evaluate(()=>{
    window.__pinkBellCalls=0;
    window.AudioContext=class {
      state='running';currentTime=0;destination={};
      createOscillator(){return{frequency:{value:0},connect(){},disconnect(){},start(){window.__pinkBellCalls++},stop(){}}}
      createGain(){return{gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}}
    };
  });
  await page.locator('#pomodoro-chime').check();
  await page.locator('#pomodoro-start').click();
  await page.clock.fastForward(61000);
  expect(await page.evaluate(()=>window.__pinkBellCalls)).toBeGreaterThan(0);
});

test('no separate browser widget is shown when the desktop option is disabled',async({page})=>{
  await page.locator('#pomodoro-float').uncheck();
  await page.locator('#pomodoro-start').click();
  expect((await bridgeState(page)).visible).toBe(false);
  expect((await snapshot(page)).timer.running).toBe(true);
  await expect(page.locator('#pink-mini-timer')).toHaveCount(0);
});
