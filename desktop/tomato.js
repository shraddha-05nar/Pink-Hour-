const stage=document.getElementById('stage');
const face=document.getElementById('cat-face');
const clock=document.getElementById('clock');
const mode=document.getElementById('mode');
const sizeButton=document.getElementById('size-button');
const hideButton=document.getElementById('hide-button');

function formatTime(seconds) {
  const safe=Math.max(0,Math.floor(seconds));
  return String(Math.floor(safe/60)).padStart(2,'0')+':'+String(safe%60).padStart(2,'0');
}
window.pinkTomato.onState(state=>{
  if(!state.active)return;
  stage.dataset.mode=state.mode;
  stage.dataset.running=String(state.running);
  mode.textContent=state.running?(state.mode==='break'?'BREAK':'FOCUS'):'PAUSED';
  clock.textContent=formatTime(state.left);
  face.title=state.topic?state.topic+' · Right-click for controls':'Right-click for controls';
  const compact=Boolean(state.compact);
  sizeButton.textContent=compact?'＋':'−';
  sizeButton.title=compact?'Restore normal size':'Make widget smaller';
  sizeButton.setAttribute('aria-label',sizeButton.title);
});

// Mouse capture keeps receiving pointer events even while the transparent
// desktop window moves. No renderer-supplied screen offsets are trusted.
let dragPointer=null;
function endDrag(event) {
  if(dragPointer===null || (event && event.pointerId!==undefined && event.pointerId!==dragPointer))return;
  const pointer=dragPointer;
  dragPointer=null;
  stage.dataset.dragging='false';
  window.pinkTomato.dragEnd();
  try {
    if(stage.hasPointerCapture(pointer))stage.releasePointerCapture(pointer);
  } catch { /* The pointer can already have been released by the OS. */ }
}
stage.addEventListener('pointerdown',event=>{
  if(event.button!==0 || !event.isPrimary || event.target.closest('button') || dragPointer!==null)return;
  event.preventDefault();
  dragPointer=event.pointerId; stage.dataset.dragging='true';
  try{stage.setPointerCapture(dragPointer)}catch{ /* fall back to the window-level handlers */ }
  window.pinkTomato.dragStart();
});
window.addEventListener('pointermove',event=>{
  if(dragPointer===null || event.pointerId!==dragPointer)return;
  if((event.buttons&1)===0){endDrag(event);return}
  window.pinkTomato.dragMove();
});
window.addEventListener('pointerup',endDrag);
window.addEventListener('pointercancel',endDrag);
stage.addEventListener('lostpointercapture',endDrag);
window.addEventListener('blur',()=>endDrag());
face.addEventListener('contextmenu',event=>{event.preventDefault();window.pinkTomato.menu()});
face.addEventListener('dblclick',()=>window.pinkTomato.openApp());
face.addEventListener('keydown',event=>{
  if(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10')){event.preventDefault();window.pinkTomato.menu()}
});
face.addEventListener('click',event=>{if(event.detail===0)window.pinkTomato.openApp()});
sizeButton.addEventListener('click',()=>window.pinkTomato.resize());
hideButton.addEventListener('click',()=>window.pinkTomato.hide());
