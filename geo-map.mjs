// Offline Daejeon corridor, north up. Coordinates in the extract are metres.
import {streets,regions,buildings,labels} from './daejeon-data.mjs';

export function localPoint({lat,lng}) {
  return [(lng-127.4)*89600,(lat-36.35)*111195];
}

export function along(points,s) {
  let a=0,b=points.length-1;
  while(b-a>1){
    const m=(a+b)>>1;
    if(points[m][2]<s)a=m;else b=m;
  }
  const [x,y,start]=points[a], [X,Y,end]=points[b];
  const t=Math.max(0,Math.min(1,(s-start)/(end-start)));
  return [x+(X-x)*t,y+(Y-y)*t,Math.atan2(X-x,Y-y),b];
}

function shape(row) {
  let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
  for(let i=1;i<row.length;i+=2){
    left=Math.min(left,row[i]);right=Math.max(right,row[i]);
    bottom=Math.min(bottom,row[i+1]);top=Math.max(top,row[i+1]);
  }
  return {row,left,right,bottom,top};
}
const land=regions.map(shape).sort((a,b)=>b.row[0]-a.row[0]);
const roads=streets.map(shape).sort((a,b)=>a.row[0]-b.row[0]);
const blocks=buildings.map(shape).sort((a,b)=>b.bottom-a.bottom);
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));

function background(ctx,w,h,cx,cy,z,pitch) {
  const x=v=>w/2+(v-cx)*z, y=v=>h/2-(v-cy)*z*pitch;
  const visible=f=>x(f.right)>-5&&x(f.left)<w+5&&y(f.bottom)>-5&&y(f.top)<h+100*z;
  ctx.fillStyle='#192736';ctx.fillRect(0,0,w,h);
  function path(r,height=0) {
    ctx.beginPath();
    for(let i=1;i<r.length;i+=2)ctx.lineTo(x(r[i]),y(r[i+1])-height);
  }
  for(const f of land)if(visible(f)){
    path(f.row);ctx.fillStyle=['#175477','#1b443e','#24384a'][f.row[0]];ctx.fill();
  }
  ctx.lineCap=ctx.lineJoin='round';
  for(const f of roads)if(visible(f)){
    const cat=f.row[0];
    path(f.row);
    ctx.lineWidth=Math.max(cat*.85,z*[0,5,10,16][cat]);
    ctx.strokeStyle=['','#34495c','#526477','#738296'][cat];ctx.stroke();
  }
  if(z>.19)for(const f of blocks)if(visible(f)){
    const r=f.row, lift=r[0]*z*(pitch<1?.78:0);
    if(lift>1){
      const gap=Math.max(.8,lift*.28);
      ctx.fillStyle='#101c29';path(r,-gap);ctx.fill();
      ctx.fillStyle='#354657';
      for(let i=1;i<r.length;i+=2){
        const j=i+2>=r.length?1:i+2;
        const x1=x(r[i]),y1=y(r[i+1]),x2=x(r[j]),y2=y(r[j+1]);
        ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineTo(x2,y2-lift);ctx.lineTo(x1,y1-lift);ctx.fill();
      }
    }
    path(r,lift);ctx.fillStyle=lift>6?'#60778b':'#435668';ctx.fill();
    ctx.strokeStyle='#243340';ctx.lineWidth=.65;ctx.stroke();
  }
  const occupied=[];
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=4;
  for(const [a,b,name,road] of labels) {
    const px=x(a),py=y(b);
    if(px<0||py<0||px>w||py>h||(z<.18&&road))continue;
    const radius=name.length*7+10;
    if(occupied.some(([u,v,r])=>Math.abs(u-px)<r+radius&&Math.abs(v-py)<35))continue;
    occupied.push([px,py,radius]);
    ctx.font=road?'600 12px system-ui':'bold 15px system-ui';
    ctx.strokeStyle='#14283b';ctx.strokeText(name,px,py);
    ctx.fillStyle=road?'#d2dce5':'#f1f7ff';ctx.fillText(name,px,py);
  }
}

export function initGeoMap(screen) {
  const root=document.createElement('section');
  root.className='geo-map';
  root.setAttribute('aria-label','대전 모의주행 지도');
  root.innerHTML='<canvas aria-label="용운동에서 충남대 중앙도서관 인근까지의 경로"></canvas>'+
    '<div class="geo-tools"><button data-act="fit">전체 경로</button><button data-act="in" aria-label="지도 확대">＋</button>'+
    '<button data-act="out" aria-label="지도 축소">−</button></div>'+
    '<div class="geo-credit"><a href="https://openfreemap.org">OpenFreeMap</a> · <a href="https://openmaptiles.org">© OpenMapTiles</a> · '+
    '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://routing.openstreetmap.de/about.html">OSRM</a> · '+
    '<a href="https://www.openstreetmap.org/fixthemap">지도 수정</a></div>';
  root.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer';});
  screen.prepend(root);
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  const cache=document.createElement('canvas');
  const fit=root.querySelector('[data-act="fit"]');
  let points,extent,overview=false,zoom=.74,flat=false,progress=0,base,drag,offset;
  function render(){
    if(!points||root.hidden)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,1.6);
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);base=null;
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const [vx,vy,bearing,index]=along(points,progress*points.at(-1)[2]);
    const [left,right,bottom,top]=extent;
    const compact=screen.clientWidth<760 && screen.clientHeight>550;
    const pitch=flat||overview?1:.72;
    const z=overview?Math.max(.005,Math.min((w-110)/(right-left),(h-180)/(top-bottom))):zoom;
    const cx=overview?(left+right)/2:vx+(offset?.[0]??0);
    const cy=overview?(top+bottom)/2:vy+(offset?.[1]??0);
    const x=a=>w/2+(a-cx)*z,y=b=>h/2-(b-cy)*z*pitch;
    const margin=125;
    if(!base||base.z!==z||base.pitch!==pitch||Math.abs(x(base.cx)-w/2)>margin-4||Math.abs(y(base.cy)-h/2)>margin-4){
      const bw=w+2*margin,bh=h+2*margin;
      cache.width=Math.round(bw*dpr);cache.height=Math.round(bh*dpr);
      const c=cache.getContext('2d');
      c.setTransform(dpr,0,0,dpr,0,0);
      background(c,bw,bh,cx,cy,z,pitch);
      base={cx,cy,z,pitch};
    }
    ctx.drawImage(cache,x(base.cx)-w/2-margin,y(base.cy)-h/2-margin,w+2*margin,h+2*margin);
    ctx.lineJoin=ctx.lineCap='round';
    function line(start,end,color,size) {
      ctx.beginPath();ctx.moveTo(x(vx),y(vy));
      for(let i=start;i!==end;i+=end<start?-1:1)ctx.lineTo(x(points[i][0]),y(points[i][1]));
      ctx.lineWidth=size;ctx.strokeStyle=color;ctx.stroke();
    }
    const thick=overview?5:9;
    line(index-1,-1,'#91a5ba',thick-1);
    line(index,points.length,'#09294f',thick+5);
    line(index,points.length,'#68d9ff',thick+2);
    line(index,points.length,'#1686ff',thick-1);
    function pin(pt,label,color) {
      const px=x(pt[0]),py=y(pt[1]);
      if(px<0||px>w||py<0||py>h)return;
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(px,py,8,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();
      ctx.font='bold 13px system-ui';ctx.textAlign='center';
      const width=ctx.measureText(label).width+22;
      const center=clamp(px,width/2+6,w-width/2-6),ty=Math.max(8,py-53);
      ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(center-width/2,ty,width,29,9);ctx.fill();
      ctx.fillStyle='white';ctx.fillText(label,center,ty+19);
    }
    if(overview)pin(points[0],'용운동','#385775');
    pin(points.at(-1),compact?'충남대':'충남대 중앙도서관 인근','#d83d59');
    ctx.save();ctx.translate(x(vx),y(vy));ctx.rotate(Math.atan2(Math.sin(bearing),Math.cos(bearing)*pitch));
    ctx.fillStyle='#3588ff44';ctx.beginPath();ctx.arc(0,0,24,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#1976ff';ctx.strokeStyle='#fff';ctx.lineWidth=3;
    const car=new Path2D('M0 -17 L13 13 L0 8 L-13 13Z');ctx.fill(car);ctx.stroke(car);ctx.restore();
    const buttonText=overview||offset?'내 위치':'전체 경로';
    if(fit.textContent!==buttonText)fit.textContent=buttonText;
  }
  root.querySelector('.geo-tools').onclick=e=>{
    const action=e.target.dataset.act;
    if(!action)return;
    if(action==='fit'){overview=!offset&&!overview;offset=null;}
    else {overview=false;zoom=clamp(zoom*(action==='in'?1.6:1/1.6),.16,2.4);}
    render();
  };
  canvas.onpointerdown=e=>{
    if(overview||drag)return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,origin:offset||[0,0]};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    offset=[clamp(drag.origin[0]+(drag.x-e.clientX)/zoom,-1500,1500),clamp(drag.origin[1]+(e.clientY-drag.y)/zoom/(flat?1:.72),-1500,1500)];
    render();
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  root.hidden=true;
  new ResizeObserver(render).observe(root);
  return {
    start(route) {
      if(route.dataset!=='daejeon'){this.stop();return;}
      points=route.path.map(p=>[...localPoint(p),p.meters]);
      extent=points.reduce(([l,r,b,t],[x,y])=>[Math.min(l,x),Math.max(r,x),Math.min(b,y),Math.max(t,y)],[Infinity,-Infinity,Infinity,-Infinity]);
      offset=drag=base=null;overview=false;progress=0;
      root.hidden=false;screen.classList.add('geo-trip');
    },
    update(p,isFlat) {progress=p;flat=isFlat;render();},
    stop(){points=base=null;root.hidden=true;screen.classList.remove('geo-trip');cache.width=cache.height=1;}
  };
}
