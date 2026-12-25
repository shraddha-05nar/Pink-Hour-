// Treat IPC sent by renderers as untrusted input.
function sanitizeTimerState(value) {
  if (!value || typeof value !== 'object' || typeof value.active !== 'boolean') return null;
  if (!value.active) return { active: false, visible: false };
  if (!['focus', 'break'].includes(value.mode) || typeof value.running !== 'boolean'
      || typeof value.visible !== 'boolean' || !Number.isFinite(value.left)
      || !Number.isFinite(value.progress)) return null;
  return {
    active: true,
    visible: value.visible,
    mode: value.mode,
    running: value.running,
    left: Math.max(0, Math.min(10800, Math.floor(value.left))),
    progress: Math.max(0, Math.min(1, value.progress)),
    topic: typeof value.topic === 'string' ? value.topic.slice(0, 180).replace(/[\r\n]/g, ' ') : '',
  };
}
const WIDGET_SIZES=Object.freeze({ regular:{width:194,height:178}, compact:{width:126,height:116} });
function resizedWidgetBounds(bounds, workArea, compact) {
  const size=compact?WIDGET_SIZES.compact:WIDGET_SIZES.regular;
  const x=Math.round(bounds.x+(bounds.width-size.width)/2);
  const y=Math.round(bounds.y+(bounds.height-size.height)/2);
  return {
    x:Math.max(workArea.x,Math.min(x,workArea.x+workArea.width-size.width)),
    y:Math.max(workArea.y,Math.min(y,workArea.y+workArea.height-size.height)),
    ...size
  };
}
// The cursor and BrowserWindow bounds are both Electron DIP coordinates.
// Retain the point on the cat that the user originally grabbed.
function draggedWidgetPosition(startBounds,startCursor,cursor) {
  return {
    x:Math.round(startBounds.x+cursor.x-startCursor.x),
    y:Math.round(startBounds.y+cursor.y-startCursor.y)
  };
}
function clampWidgetPosition(bounds,workArea) {
  return {
    x:Math.max(workArea.x,Math.min(bounds.x,workArea.x+workArea.width-bounds.width)),
    y:Math.max(workArea.y,Math.min(bounds.y,workArea.y+workArea.height-bounds.height))
  };
}
function widgetAnchorPosition(bounds,workArea,anchor) {
  const margin=20;
  const left=workArea.x+margin, top=workArea.y+margin;
  const right=workArea.x+workArea.width-bounds.width-margin;
  const bottom=workArea.y+workArea.height-bounds.height-margin;
  const anchors={
    'top-left':[left,top],'top-right':[right,top],
    'bottom-left':[left,bottom],'bottom-right':[right,bottom],
    center:[workArea.x+(workArea.width-bounds.width)/2,workArea.y+(workArea.height-bounds.height)/2]
  };
  if(!Object.hasOwn(anchors,anchor))return null;
  const [x,y]=anchors[anchor];
  return clampWidgetPosition({...bounds,x:Math.round(x),y:Math.round(y)},workArea);
}
module.exports = { sanitizeTimerState, resizedWidgetBounds, WIDGET_SIZES, draggedWidgetPosition, clampWidgetPosition, widgetAnchorPosition };
