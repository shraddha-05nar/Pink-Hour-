const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'tomato.js'),'utf8');
function renderer() {
  const elements=new Map(), actions=[],windowListeners={};
  let onState;
  function getElementById(id) {
    if(!elements.has(id))elements.set(id,{
      dataset:{},listeners:{},attrs:{},captured:null,
      setAttribute(key,value){this.attrs[key]=value},
      addEventListener(type,cb){this.listeners[type]=cb},
      setPointerCapture(pointer){this.captured=pointer},
      hasPointerCapture(pointer){return this.captured===pointer},
      releasePointerCapture(pointer){if(this.captured===pointer)this.captured=null},
      click(){this.listeners.click?.({detail:1})},
    });
    return elements.get(id);
  }
  vm.runInNewContext(source,{
    document:{getElementById},window:{
      addEventListener(type,cb){windowListeners[type]=cb},
      pinkTomato:{
        onState(cb){onState=cb},menu(){actions.push('menu')},openApp(){actions.push('open')},
        hide(){actions.push('hide')},resize(){actions.push('resize')},
        dragStart(){actions.push('drag-start')},dragMove(){actions.push('drag-move')},dragEnd(){actions.push('drag-end')},
      }
    },
  });
  return {e:getElementById,actions,update:state=>onState(state),emit:(type,event)=>windowListeners[type]?.(event)};
}
const focus={active:true,visible:true,mode:'focus',running:true,left:1500,progress:0,topic:'Algorithms',compact:false};
const pointer=(overButton=false,extra={})=>({
  pointerId:7,isPrimary:true,button:0,buttons:1,
  preventDefault(){},
  target:{closest(){return overButton?{}:null}},
  ...extra
});
test('the same cat shows focus, break and focus again with the correct countdown',()=>{
  const {e,update}=renderer();update(focus);
  assert.equal(e('stage').dataset.mode,'focus');
  assert.equal(e('mode').textContent,'FOCUS');
  assert.equal(e('clock').textContent,'25:00');
  update({...focus,mode:'break',left:300});
  assert.equal(e('stage').dataset.mode,'break');
  assert.equal(e('mode').textContent,'BREAK');
  assert.equal(e('clock').textContent,'05:00');
  update({...focus,left:1500});
  assert.equal(e('mode').textContent,'FOCUS');
});
test('compact and close controls still forward actions',()=>{
  const {e,update,actions}=renderer();
  update(focus);assert.equal(e('size-button').attrs['aria-label'],'Make widget smaller');
  e('size-button').click();update({...focus,compact:true});
  assert.equal(e('size-button').attrs['aria-label'],'Restore normal size');
  e('size-button').click();e('hide-button').click();
  assert.deepEqual(actions,['resize','resize','hide']);
});
test('pause state remains visible for the cat during either phase',()=>{
  const {e,update}=renderer();
  update({...focus,mode:'break',running:false,left:221});
  assert.equal(e('mode').textContent,'PAUSED');assert.equal(e('clock').textContent,'03:41');
});
test('left drag captures the pointer, sends native move and releases it on mouse-up',()=>{
  const {e,actions,emit}=renderer(),stage=e('stage');
  stage.listeners.pointerdown(pointer());
  assert.equal(stage.captured,7);
  assert.equal(stage.dataset.dragging,'true');
  emit('pointermove',pointer());emit('pointermove',pointer());
  emit('pointerup',pointer(false,{buttons:0}));
  assert.equal(stage.captured,null);
  assert.equal(stage.dataset.dragging,'false');
  assert.deepEqual(actions,['drag-start','drag-move','drag-move','drag-end']);
});
test('dragging on a control or right button does not start a native drag',()=>{
  const {e,actions}=renderer();
  e('stage').listeners.pointerdown(pointer(true));
  e('stage').listeners.pointerdown(pointer(false,{button:2,buttons:2}));
  assert.deepEqual(actions,[]);
});
test('cancel, lost capture, blur and lost button release stop the drag without a second end',()=>{
  const {e,actions,emit}=renderer(),stage=e('stage');
  stage.listeners.pointerdown(pointer());emit('pointercancel',pointer());
  stage.listeners.pointerdown(pointer());stage.listeners.lostpointercapture(pointer());
  stage.listeners.pointerdown(pointer());emit('blur',{});
  stage.listeners.pointerdown(pointer());emit('pointermove',pointer(false,{buttons:0}));
  emit('pointerup',pointer(false,{buttons:0}));
  assert.deepEqual(actions,Array(4).fill(['drag-start','drag-end']).flat());
});
test('only the transparent cat is marked up, and CSS native drag regions are absent',()=>{
  const html=fs.readFileSync(path.join(__dirname,'tomato.html'),'utf8');
  const css=fs.readFileSync(path.join(__dirname,'tomato.css'),'utf8');
  assert.match(html,/src="break-cat\.png"/);
  assert.doesNotMatch(html,/class="tomato"/);
  assert.doesNotMatch(css,/app-region\s*:\s*drag\b/);
  const png=fs.readFileSync(path.join(__dirname,'break-cat.png'));
  assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
  assert.equal(png[25],6);
});
