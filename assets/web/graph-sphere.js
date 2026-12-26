;(function(scope){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function layout(ids){const sorted=[...ids].sort(),count=sorted.length,golden=Math.PI*(3-Math.sqrt(5));return new Map(sorted.map((id,i)=>{if(count===1)return [id,{x:0,y:0,z:1}];if(count===2)return [id,{x:i?-.72:.72,y:0,z:Math.sqrt(1-.72**2)}];if(count===3){const angle=-Math.PI/2+i*Math.PI*2/3;return [id,{x:.72*Math.cos(angle),y:.72*Math.sin(angle),z:Math.sqrt(1-.72**2)}];}const y=1-2*(i+.5)/count,r=Math.sqrt(Math.max(0,1-y*y)),angle=i*golden;return [id,{x:Math.cos(angle)*r,y,z:Math.sin(angle)*r}];}));}
function rotate(p,yaw=0,pitch=0){const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),x=p.x*cy+p.z*sy,z=-p.x*sy+p.z*cy;return {x,y:p.y*cp-z*sp,z:p.y*sp+z*cp};}
function project(p,width,height,{yaw=0,pitch=0,zoom=1,panX=0,panY=0}={}){const q=rotate(p,yaw,pitch),r=Math.max(28,Math.min(width-44,height-44)/2),z=clamp(q.z,-1,1),scale=clamp(zoom,.55,2.5);return {x:width/2+q.x*r*scale+panX,y:height/2+q.y*r*scale+panY,z,radius:r,depth:(z+1)/2,size:6+3*(z+1)/2};}
function unrotate(p,yaw=0,pitch=0){const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw),y=p.y*cp+p.z*sp,z=-p.y*sp+p.z*cp;return {x:p.x*cy-z*sy,y,z:p.x*sy+z*cy};}
// A screen-plane displacement preserves depth, including outside the unit sphere.
function dragNode(p,dx,dy,width,height,view={}){const q=project(p,width,height,view),scale=q.radius*clamp(view.zoom??1,.55,2.5),delta=unrotate({x:dx/scale,y:dy/scale,z:0},view.yaw,view.pitch);return {x:p.x+delta.x,y:p.y+delta.y,z:p.z+delta.z};}
// The contour is independent of node count, view rotation and relationship data.
function contour(width,height,view={},segments=64){const center=project({x:0,y:0,z:0},width,height,view),radius=center.radius*clamp(view.zoom??1,.55,2.5);return Array.from({length:segments},(_,i)=>{const angle=Math.PI*2*i/segments;return {x:center.x+Math.cos(angle)*radius,y:center.y+Math.sin(angle)*radius};});}
function returnHome(from,home,t){if(t>=1)return {...home};if(t<=0)return {...from};const p=clamp(t,0,1),ease=1-(1-p)**3;return {x:from.x+(home.x-from.x)*ease,y:from.y+(home.y-from.y)*ease,z:from.z+(home.z-from.z)*ease};}
function rotateDrag(view,dx,dy){return {...view,yaw:(view.yaw||0)+dx*.007,pitch:clamp((view.pitch||0)-dy*.007,-Math.PI/2,Math.PI/2)};}
function edgeStyle(meta={}){return {directed:meta.directed===true,dash:meta.directed===true?null:'7 6'};}
const api={layout,rotate,unrotate,project,dragNode,contour,returnHome,rotateDrag,edgeStyle};if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.defineProperty(scope,'AcManagerSphere',{value:Object.freeze(api),configurable:true});
})(globalThis);
