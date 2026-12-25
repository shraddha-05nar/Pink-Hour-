const test=require('node:test');
const assert=require('node:assert/strict');
const {sanitizeTimerState}=require('./state.cjs');
const active={active:true, visible:true, mode:'focus',running:true,left:75,progress:.25,topic:'Machine learning'};

test('inactive state is hidden and has no stale countdown',()=>{
  assert.deepEqual(sanitizeTimerState({active:false,visible:true,left:10}),{active:false,visible:false});
});
test('valid focus state is forwarded',()=>assert.deepEqual(sanitizeTimerState(active),active));
test('invalid mode, nonfinite countdown and malformed input are rejected',()=>{
  assert.equal(sanitizeTimerState(null),null);
  assert.equal(sanitizeTimerState({...active,mode:'wrong'}),null);
  assert.equal(sanitizeTimerState({...active,left:Infinity}),null);
  assert.equal(sanitizeTimerState({...active,visible:'yes'}),null);
});
test('bounds and topic are clamped',()=>{
  const result=sanitizeTimerState({...active,left:-20,progress:2,topic:'a'.repeat(200)});
  assert.equal(result.left,0); assert.equal(result.progress,1); assert.equal(result.topic.length,180);
});

const {resizedWidgetBounds,WIDGET_SIZES}=require('./state.cjs');
test('compact mode keeps the centre and changes actual window dimensions',()=>{
  const area={x:0,y:0,width:1920,height:1080};
  const bounds={x:400,y:200,...WIDGET_SIZES.regular};
  const small=resizedWidgetBounds(bounds,area,true);
  assert.deepEqual(small,{x:434,y:231,...WIDGET_SIZES.compact});
  assert.deepEqual(resizedWidgetBounds(small,area,false),bounds);
});
test('restoring near the edge stays on the current monitor',()=>{
  const area={x:-1920,y:0,width:1920,height:1080};
  const bounds={x:-126,y:964,...WIDGET_SIZES.compact};
  const large=resizedWidgetBounds(bounds,area,false);
  assert.equal(large.x+large.width,0); assert.equal(large.y+large.height,1080);
});

const {draggedWidgetPosition,clampWidgetPosition,widgetAnchorPosition}=require('./state.cjs');
test('drag uses cursor delta without changing the grabbed point on the widget',()=>{
  const bounds={x:600,y:200,width:194,height:178};
  assert.deepEqual(draggedWidgetPosition(bounds,{x:650,y:250},{x:780,y:420}),{x:730,y:370});
});
test('drag supports moving onto a monitor with negative coordinates',()=>{
  const bounds={x:20,y:90,width:194,height:178};
  assert.deepEqual(draggedWidgetPosition(bounds,{x:70,y:140},{x:-600,y:220}),{x:-650,y:170});
});
test('release clamps a partly-offscreen widget into the selected work area',()=>{
  assert.deepEqual(clampWidgetPosition({x:-30,y:950,width:194,height:178},{x:0,y:0,width:1920,height:1080}),{x:0,y:902});
});
test('right-click anchor positions stay inside the current monitor',()=>{
  const bounds={x:500,y:500,width:194,height:178},area={x:-1920,y:0,width:1920,height:1080};
  assert.deepEqual(widgetAnchorPosition(bounds,area,'bottom-right'),{x:-214,y:882});
  assert.deepEqual(widgetAnchorPosition(bounds,area,'top-left'),{x:-1900,y:20});
  assert.equal(widgetAnchorPosition(bounds,area,'invalid'),null);
});
