import {initGeoMap} from './geo-map.mjs';
// All scene coordinates are metres. Only the centreline is based on the selected
// route. The buildings, lane widths and scenery are illustrative.
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const noise=i=>Math.abs(Math.sin(i*71.37+2.1)*2314.57)%1;

export function makeTrack(path) {
  const first=path[0], length=path.at(-1).meters;
  const east=111195*Math.cos(first.lat*Math.PI/180);
  const points=path.map(p=>({x:(p.lng-first.lng)*east,y:(p.lat-first.lat)*111195,s:p.meters}));
  function point(s) {
    let a=0,b=points.length-1;
    while (b-a>1) {
      const m=(a+b)>>1;
      if (points[m].s<s) a=m; else b=m;
    }
    const p=points[a],q=points[b],t=(s-p.s)/(q.s-p.s);
    return {x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t};
  }
  function frame(s,span=6) {
    const p=point(s),a=point(s-span),b=point(s+span);
    const angle=Math.atan2(b.x-a.x,b.y-a.y);
    return {...p,s,sin:Math.sin(angle),cos:Math.cos(angle)};
  }
  return {length,points,frame};
}

export function camera(track,s,width,height) {
  const eye=track.frame(s,15);
  const compact=width<760;
  const cx=width*.5;
  const cy=height*.62;
  const horizon=cy*.53;
  const focal=Math.min(width*.95,height*.95);
  const behind=clamp(focal/45,10,20);
  const altitude=(cy-horizon)*behind/focal;
  function project(p,side=0,z=0) {
    const x=p.x-eye.x+p.cos*side,y=p.y-eye.y-p.sin*side;
    const depth=behind+x*eye.sin+y*eye.cos;
    const scale=focal/Math.max(1,depth);
    return {x:cx+(x*eye.cos-y*eye.sin)*scale,y:horizon+(altitude-z)*scale,depth};
  }
  return {cx,cy,horizon,project};
}

function vehicle(ctx,x,y,scale,braking) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  const paint=(d,color)=>{
    ctx.fillStyle=color;
    ctx.fill(new Path2D(d));
  };
  const grad=ctx.createLinearGradient(0,-65,0,10);
  for(const [t,c] of [[0,'#93b4db'],[.16,'#f6fbff'],[.52,'#abc3df'],[.65,'white'],[1,'#657f9e']])grad.addColorStop(t,c);
  ctx.shadowColor='#091525';ctx.shadowBlur=14;
  paint('M-48 -3 Q0 -24 48 -3 L53 9 Q0 25 -53 9Z','#091422aa');
  ctx.shadowBlur=0;
  paint('M-43 -17H-30V10H-43Z M43 -17H30V10H43Z','#0b1424');
  paint('M-45 -11L-42 -36L-32 -58Q-29 -65 0 -65Q29 -65 32 -58L42 -36L45 -11L41 2Q0 10 -41 2Z',grad);
  paint('M-29 -55 Q0 -60 29 -55L35 -34Q0 -38 -35 -34Z','#142b47');
  paint('M-26 -53Q0 -57 26 -53L31 -42Q0 -48 -31 -42Z','#385371');
  paint('M-42 -31Q0 -34 42 -31L40 -20L-40 -20Z','#142032');
  ctx.shadowColor='#ff3349';ctx.shadowBlur=braking?18:5;
  paint('M-42 -30L42 -30L41 -24H27L23 -27H-23L-27 -24H-41Z',braking?'#ff2038':'#ff5266');
  ctx.shadowBlur=0;
  paint('M-42 -9L-24 -6H24L42 -9L37 3Q0 12 -37 3Z','#1c2a3d');
  paint('M-11 -18H11V-10H-11Z','#eaf5fc');
  ctx.restore();
}

function draw(ctx,track,s,w,h,stopped) {
  const {cx,cy,horizon,project}=camera(track,s,w,h);
  const sky=ctx.createLinearGradient(0,0,0,horizon+12);
  sky.addColorStop(0,'#132c54');sky.addColorStop(.69,'#759bdd');sky.addColorStop(1,'#ffd4b4');
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,horizon+10);
  const ground=ctx.createLinearGradient(0,horizon,0,h);
  ground.addColorStop(0,'#647d95');ground.addColorStop(1,'#1a3045');
  ctx.fillStyle=ground;ctx.fillRect(0,horizon,w,h-horizon);
  function poly(color,...pts) {
    if(pts.some(p=>p.depth<=0))return;
    ctx.fillStyle=color;
    ctx.beginPath();
    for(const p of pts)ctx.lineTo(p.x,p.y);
    ctx.closePath();ctx.fill();
  }
  const at=d=>track.frame(d);
  const end=track.length;
  const near=Math.floor(s/2)*2-14;
  const far=Math.min(near+260,Math.ceil(end/2)*2);
  // Painter's order. Offset lanes follow the tangent through turns.
  let b=at(far);
  for(let d=far-2;d>=near;d-=2) {
    const a=at(d);
    const strip=(l,r,c)=>poly(c,project(a,l),project(b,l),project(b,r),project(a,r));
    strip(-10,10,'#7a889b');
    strip(-7.5,7.5,'#26384f');
    for(const k of [-1,1]) {
      strip(k*7.1,k*7.23,'#c6d6dc');
      if(d%6===0)strip(k*2.35,k*2.5,'#d3e1ed');
      if(d%24===0 && d+17<end && Math.abs(a.sin*b.cos-a.cos*b.sin)<.11) {
        const i=d/24+k*151, height=6+noise(i)*31, gap=10+noise(i+3)*5;
        const back=at(d+17);
        const face=(f,x,z)=>project(f,k*(gap+x),z);
        const frontColor=k>0?'#536c87':'#637f9b';
        poly('#354e6c',face(a,0,0),face(back,0,0),face(back,0,height),face(a,0,height));
        poly(frontColor,face(a,0,0),face(a,12,0),face(a,12,height),face(a,0,height));
        poly('#9fb7cc',face(a,0,height),face(a,12,height),face(back,12,height),face(back,0,height));
        for(let z=2;z<height-1;z+=3.4) {
          poly(noise(i+z)>.65?'#ffe3ac':'#223e5a',face(a,1,z),face(a,11,z),face(a,11,z+1.25),face(a,1,z+1.25));
          poly(noise(i-z)>.8?'#ffda9d':'#577696',face(a,0,z),face(back,0,z),face(back,0,z+1.25),face(a,0,z+1.25));
        }
        for(let col=2;col<=10;col+=2) {
          poly(frontColor,face(a,col,0),face(a,col+.36,0),face(a,col+.36,height),face(a,col,height));
        }
        for(let step=2;step<17;step+=3) {
          const post=at(d+step),edge=at(d+step+.4);
          poly('#354e6c',face(post,0,0),face(edge,0,0),face(edge,0,height),face(post,0,height));
        }
        const foot=project(a,k*8.2),lamp=project(a,k*8.2,6),tip=project(a,k*6.5,6.3);
        if(foot.depth>2) {
          ctx.strokeStyle='#273951';ctx.lineWidth=Math.max(1,(foot.y-lamp.y)/40);
          ctx.beginPath();ctx.moveTo(foot.x,foot.y);ctx.lineTo(lamp.x,lamp.y);ctx.lineTo(tip.x,tip.y);ctx.stroke();
          ctx.fillStyle='#ffedbb';ctx.beginPath();ctx.ellipse(tip.x,tip.y,ctx.lineWidth*2,ctx.lineWidth*.7,0,0,Math.PI*2);ctx.fill();
        }
      }
    }
    if(d<end) {
      if(d+2>end)b=at(end);
      strip(-1.75,1.75,d<s?'#3e6995':'#137dff');
      strip(-1.75,-1.62,'#62d9ff');strip(1.62,1.75,'#62d9ff');
      if(d>s+4 && d%16===0) {
        const m=at(d+1);
        poly('#cbf5ff',project(a,-1),project(b),project(a,1),project(m));
      }
    }
    b=a;
  }
  const haze=ctx.createLinearGradient(0,horizon-65,0,horizon+85);
  haze.addColorStop(0,'#95b8e200');haze.addColorStop(.39,'#adc9eb97');haze.addColorStop(1,'#a3c8f200');
  ctx.fillStyle=haze;ctx.fillRect(0,horizon-65,w,150);
  const remaining=end-s;
  if(remaining<240) {
    const p=project(at(end));
    if(p.depth>0 && p.x>=0 && p.x<=w) {
      const radius=clamp(h*.07,6,15);
      const y=Math.max(radius+4,Math.min(p.y-radius*2.6,cy-Math.min(h*.35,108)));
      ctx.fillStyle='#ff5265';ctx.fillRect(p.x-1,y,2,Math.max(0,p.y-y));
      ctx.beginPath();ctx.arc(p.x,y,radius,0,2*Math.PI);ctx.fill();
      ctx.fillStyle='white';ctx.beginPath();ctx.arc(p.x,y,radius*.4,0,2*Math.PI);ctx.fill();
    }
  }
  vehicle(ctx,cx,cy,clamp(Math.min(w/485,h/420),.33,1.24),stopped);
}

function overview(canvas,track) {
  const ctx=canvas.getContext('2d');
  const bounds=track.points.reduce((r,p)=>[
    Math.min(r[0],p.x),Math.max(r[1],p.x),Math.min(r[2],p.y),Math.max(r[3],p.y)
  ],[Infinity,-Infinity,Infinity,-Infinity]);
  const [l,r,b,t]=bounds;
  const scale=Math.min(272/Math.max(1,r-l),108/Math.max(1,t-b));
  const pos=p=>[160+(p.x-(l+r)/2)*scale,80-(p.y-(t+b)/2)*scale];
  const route=new Path2D();
  for(const p of track.points)route.lineTo(...pos(p));
  return s=>{
    ctx.clearRect(0,0,320,160);
    ctx.lineCap=ctx.lineJoin='round';
    ctx.strokeStyle='#64baff';ctx.lineWidth=7;ctx.stroke(route);
    for(const [p,color,radius] of [[track.points[0],'#9baeca',7],[track.points.at(-1),'#ff5265',12],[track.frame(s),'#1278ff',10]]){
      ctx.beginPath();ctx.arc(...pos(p),radius,0,Math.PI*2);
      ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke();
    }
  };
}

export function initDriveView(screen,map) {
  const geo=initGeoMap(screen);
  const canvas=document.createElement('canvas');
  canvas.className='drive-landscape';
  canvas.setAttribute('aria-hidden','true');
  const strip=document.createElement('div');
  strip.className='drive-banner';
  strip.innerHTML='<div class="drive-goal"><small>모의주행 · 가상 도로</small><strong></strong><span></span></div>'+
    '<canvas width="320" height="160" aria-label="전체 경로와 현재 위치"></canvas>'+
    '<button type="button" aria-label="3D 주행 보기" aria-pressed="true">2D</button>';
  screen.prepend(canvas,strip);
  const title=strip.querySelector('strong'),status=strip.querySelector('span');
  const toggle=strip.querySelector('button');
  const ctx=canvas.getContext('2d');
  let drive,track,inset,active=!!ctx,last,position,stamp=-Infinity;
  function redraw(force=false) {
    if(!drive||!last)return;
    const now=performance.now();
    if(!force&&now-stamp<33&&last.progress<1)return;
    stamp=now;
    const s=track.length*last.progress;
    if(drive.dataset)geo.update(last.progress,!active);
    inset(s);
    const left=drive.distanceMeters*(1-last.progress);
    const label=last.arrived?'목적지 도착':(last.paused?'일시정지 · ':last.waiting?'신호 대기 · ':'')+
      (left>=1000?(left/1000).toFixed(1)+' km':Math.round(left)+' m')+' 남음';
    if(status.textContent!==label)status.textContent=label;
    if(!active)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(2,devicePixelRatio);
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    draw(ctx,track,s,w,h,last.waiting||last.arrived||last.paused);
  }
  function mode() {
    strip.hidden=!drive;
    canvas.hidden=!active||!drive;
    screen.classList.toggle('has-simulation',!!drive);
    screen.classList.toggle('drive-3d',!!drive&&active);
    toggle.textContent=active?'2D':'3D';
    toggle.setAttribute('aria-label',active?'2D 지도로 전환':'3D 주행으로 전환');
    if (!active && position && !drive?.dataset) map.setSimulation(position);
    toggle.disabled=!ctx;
    redraw(true);
  }
  toggle.onclick=()=>{active=!active;mode();};
  new ResizeObserver(()=>redraw(true)).observe(screen);
  mode();
  return {
    showPosition(value) {
      position=value;
      if(!active && !drive?.dataset)map.setSimulation(value);
    },
    start(route) {
      drive=route;
      geo.start(route);
      strip.querySelector('small').textContent=route.dataset?'모의주행 · 중앙도서관 인근':'모의주행 · 가상 도로';
      track=makeTrack(route.path);
      title.textContent=route.destination?.name||route.name.split('→').at(-1).trim();
      inset=overview(strip.querySelector('canvas'),track);
      last=null;stamp=-Infinity;
      mode();
    },
    update(progress,waiting,arrived,paused) {
      const force=!last||last.waiting!==waiting||last.arrived!==arrived||last.paused!==paused;
      last={progress,waiting,arrived,paused};
      redraw(force);
    },
    stop(){geo.stop();drive=track=last=inset=position=null;mode();}
  };
}
