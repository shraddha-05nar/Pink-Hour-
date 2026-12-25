const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const {EventEmitter}=require('node:events');
const {sanitizeTimerState,resizedWidgetBounds,WIDGET_SIZES,draggedWidgetPosition,clampWidgetPosition,widgetAnchorPosition}=require('./state.cjs');

function bootNativeMock() {
  const handlers=new Map(),windows=[];
  let cursor={x:0,y:0};
  const area={x:0,y:0,width:1920,height:1080};
  let menuTemplate;
  class FakeWindow extends EventEmitter {
    constructor(opts) {
      super();this.bounds={x:opts.x??0,y:opts.y??0,width:opts.width,height:opts.height};
      this.visible=opts.show!==false;this.positions=[];this.webContents=new EventEmitter();
      this.webContents.setWindowOpenHandler=()=>{};this.webContents.send=()=>{};
      windows.push(this);
    }
    getBounds(){return {...this.bounds}}
    isDestroyed(){return false}
    isVisible(){return this.visible}
    isMinimized(){return false}
    showInactive(){this.visible=true}
    show(){this.visible=true}
    hide(){this.visible=false;this.emit('hide')}
    focus(){}
    removeMenu(){}
    setAlwaysOnTop(){}
    setPosition(x,y){this.positions.push({x,y});Object.assign(this.bounds,{x,y});this.emit('move')}
    setBounds(bounds){this.bounds={...bounds};this.emit('move')}
    loadURL(){return Promise.resolve()}
    loadFile(){this.webContents.emit('did-finish-load');return Promise.resolve()}
  }
  const app=new EventEmitter();
  Object.assign(app,{setName(){},requestSingleInstanceLock(){return true},whenReady(){return{then:callback=>callback()}},quit(){}});
  const electron={
    app,BrowserWindow:FakeWindow,
    Menu:{buildFromTemplate(template){menuTemplate=template;return{popup(){}}}},
    ipcMain:{on(channel,handler){handlers.set(channel,handler)}},
    screen:{getPrimaryDisplay:()=>({workArea:area}),getDisplayMatching:()=>({workArea:area}),getCursorScreenPoint:()=>({...cursor})},
  };
  const requireMock=id=>id==='electron'?electron:id==='node:path'?path:{sanitizeTimerState,resizedWidgetBounds,WIDGET_SIZES,draggedWidgetPosition,clampWidgetPosition,widgetAnchorPosition};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'main.cjs'),'utf8'),{require:requireMock,__dirname,URL,console});
  const mainEvent={sender:windows[0].webContents,senderFrame:{parent:null,url:'http://127.0.0.1:4177/'}};
  handlers.get('pink:timer-state')(mainEvent,{active:true,visible:true,mode:'focus',running:true,left:60,progress:0,topic:'Algorithms'});
  const widget=windows[1],widgetEvent={sender:widget.webContents};
  return {
    widget,setCursor(point){cursor=point},
    send(channel,event=widgetEvent){handlers.get('pink:widget-'+channel)(event)},
    menu(){handlers.get('pink:widget-menu')(widgetEvent);return menuTemplate},
  };
}
test('real main-process IPC handlers call native setPosition with cursor deltas',()=>{
  const native=bootNativeMock(),bounds=native.widget.getBounds();
  native.setCursor({x:bounds.x+40,y:bounds.y+60});
  native.send('drag-start');native.setCursor({x:bounds.x-260,y:bounds.y+270});
  native.send('drag-move');
  assert.equal(native.widget.positions.at(-1).x,bounds.x-300);
  assert.equal(native.widget.positions.at(-1).y,bounds.y+210);
  native.send('drag-end');
  const count=native.widget.positions.length;
  native.setCursor({x:500,y:500});native.send('drag-move');
  assert.equal(native.widget.positions.length,count);
});
test('untrusted IPC cannot start a drag; hiding the widget cancels an active drag',()=>{
  const native=bootNativeMock(),bounds=native.widget.getBounds(),outsider={sender:{}};
  native.setCursor({x:bounds.x+40,y:bounds.y+60});
  native.send('drag-start',outsider);
  native.setCursor({x:800,y:800});native.send('drag-move');
  assert.equal(native.widget.positions.length,0);
  native.send('drag-start');native.send('hide');
  native.setCursor({x:500,y:500});native.send('drag-move');
  assert.equal(native.widget.positions.length,0);
});
test('right-click Move widget to menu invokes native positioning',()=>{
  const native=bootNativeMock();
  const move=native.menu().find(item=>item.label==='Move widget to');
  move.submenu.find(item=>item.label==='Top left').click();
  assert.equal(native.widget.getBounds().x,20);
  assert.equal(native.widget.getBounds().y,20);
});
