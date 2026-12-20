/* Basketball: swipe up (or tap) to shoot. Every shot scores. */
{
const cv=document.getElementById('c'),x=cv.getContext('2d'),scoreEl=document.getElementById('score'),sndBtn=document.getElementById('sound');
let W,H,m,dpr,hoop,start,R;
let score=0,soundOn=true,ac=null;
let ball,parts=[],clouds=[],net=0,netV=0,idle=0,cheer=0;

function layout(){
  dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;
  cv.width=W*dpr;cv.height=H*dpr;x.setTransform(dpr,0,0,dpr,0,0);
  m=Math.min(W,H);
  hoop={x:W/2,y:H*0.3,r:m*0.12};
  start={x:W/2,y:H*0.8};R=m*0.1;
  if(!ball||ball.state==='ready')newBall();
  if(!clouds.length)for(let i=0;i<4;i++)clouds.push({x:Math.random()*W,y:H*(0.06+Math.random()*0.2),s:0.6+Math.random()*0.6,v:6+Math.random()*10});
}

function newBall(){ball={x:start.x,y:start.y,s:1,rot:0,state:'ready',t:0,grow:0,a:1};idle=0}

/* ---------- sound ---------- */
function audio(){if(!ac){try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(ac&&ac.state==='suspended')ac.resume();}
function tone(f,t0,d,type='triangle',v=0.18){
  if(!ac||!soundOn)return;const o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.value=f;o.connect(g);g.connect(ac.destination);
  const t=ac.currentTime+t0;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+0.02);g.gain.exponentialRampToValueAtTime(0.001,t+d);
  o.start(t);o.stop(t+d+0.05);
}
function whoosh(){
  if(!ac||!soundOn)return;const n=ac.sampleRate*0.4,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  f.type='bandpass';f.frequency.value=1800;s.buffer=b;s.connect(f);f.connect(g);g.connect(ac.destination);g.gain.value=0.25;s.start();
}
function yay(){[523,659,784,1047].forEach((f,i)=>tone(f,0.12+i*0.09,0.35));if(score%5===0)[784,988,1175,1568].forEach((f,i)=>tone(f,0.6+i*0.1,0.4,'square',0.08));}
function boing(){tone(320,0,0.15,'sine',0.2);tone(240,0.05,0.2,'sine',0.15)}

/* ---------- input ---------- */
let down=null;
addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;audio();down={x:e.clientX,y:e.clientY,t:performance.now()}});
addEventListener('pointerup',e=>{
  if(!down)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;down=null;
  // swipe up shoots; a plain tap also shoots so little fingers always win
  if(ball.state==='ready'&&(dy<-20||Math.hypot(dx,dy)<15))shoot(Math.max(-1,Math.min(1,dx/(m*0.3))));
});
sndBtn.addEventListener('click',()=>{soundOn=!soundOn;sndBtn.classList.toggle('off',!soundOn);audio()});

function shoot(side){
  const top={x:hoop.x,y:hoop.y-hoop.r*0.55};
  const peak={x:hoop.x+side*m*0.15,y:hoop.y-m*0.42};
  ball.state='fly';ball.t=0;ball.dur=0.9;ball.p0={x:ball.x,y:ball.y};ball.p2=top;
  ball.c={x:2*peak.x-(ball.p0.x+top.x)/2,y:2*peak.y-(ball.p0.y+top.y)/2};
  ball.spin=(side||0.4)*10;ball.rim=Math.random()<0.3;
  whoosh();
}

/* ---------- update ---------- */
const endS=0.42;
function update(dt){
  idle+=dt;cheer=Math.max(0,cheer-dt);
  clouds.forEach(c=>{c.x+=c.v*dt;if(c.x>W+150)c.x=-150});
  netV+=(-net*120-netV*10)*dt;net+=netV*dt;
  const b=ball;
  if(b.state==='ready'){b.grow=Math.min(1,b.grow+dt*4)}
  else if(b.state==='fly'){
    b.t+=dt/b.dur;const t=Math.min(1,b.t),u=1-t;
    b.x=u*u*b.p0.x+2*u*t*b.c.x+t*t*b.p2.x;b.y=u*u*b.p0.y+2*u*t*b.c.y+t*t*b.p2.y;
    b.s=1+(endS-1)*Math.pow(t,0.7);b.rot+=b.spin*dt;
    if(t>=1){if(b.rim){b.state='rim';b.t=0;boing()}else{b.state='drop';b.t=0}}
  }else if(b.state==='rim'){
    b.t+=dt/0.55;const t=Math.min(1,b.t);
    b.x=hoop.x+Math.sin(t*Math.PI*2)*hoop.r*0.5*(1-t);b.y=hoop.y-hoop.r*0.55-Math.sin(t*Math.PI)*m*0.08;b.rot+=6*dt;
    if(t>=1){b.state='drop';b.t=0}
  }else if(b.state==='drop'){
    b.t+=dt/0.35;const t=Math.min(1,b.t);
    b.x=hoop.x;b.y=hoop.y-hoop.r*0.55+t*t*hoop.r*2.4;
    if(t>0.3&&!b.scored){b.scored=true;netV=12;goal()}
    if(t>=1){b.state='fall';b.vy=m*0.6;b.t=0}
  }else if(b.state==='fall'){
    b.t+=dt;b.vy+=m*3*dt;b.y+=b.vy*dt;b.a=Math.max(0,1-b.t*1.8);
    if(b.a<=0)newBall();
  }
  parts=parts.filter(p=>(p.life-=dt)>0);
  parts.forEach(p=>{p.vy+=m*1.2*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=p.vr*dt});
}

function goal(){
  score++;scoreEl.textContent=score;scoreEl.classList.add('pop');setTimeout(()=>scoreEl.classList.remove('pop'),200);
  yay();cheer=1.2;
  const big=score%5===0,n=big?140:60,cols=['#ff4d6d','#ffd23f','#3bceac','#4d96ff','#b15eff','#ff8c42'];
  for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,sp=m*(0.3+Math.random()*(big?1.1:0.7));
    parts.push({x:hoop.x,y:hoop.y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-m*0.5,r:Math.random()*6,vr:(Math.random()-0.5)*10,life:1.4+Math.random(),c:cols[i%cols.length],w:m*(0.012+Math.random()*0.01)})}
}

/* ---------- draw ---------- */
function cloud(c){x.fillStyle='#ffffffee';const s=c.s*m*0.09;[[0,0,1],[0.9,0.15,0.8],[-0.9,0.2,0.75],[0.4,-0.4,0.8]].forEach(([dx,dy,r])=>{x.beginPath();x.arc(c.x+dx*s,c.y+dy*s,r*s,0,7);x.fill()})}

function scene(){
  const g=x.createLinearGradient(0,0,0,H*0.62);g.addColorStop(0,'#4fb3f0');g.addColorStop(1,'#bfe6fb');x.fillStyle=g;x.fillRect(0,0,W,H);
  x.fillStyle='#ffd23f';x.beginPath();x.arc(W*0.12,H*0.12,m*0.08,0,7);x.fill();
  clouds.forEach(cloud);
  // hills
  x.fillStyle='#6fcf6a';x.beginPath();x.moveTo(0,H*0.62);x.quadraticCurveTo(W*0.25,H*0.5,W*0.55,H*0.6);x.quadraticCurveTo(W*0.8,H*0.52,W,H*0.6);x.lineTo(W,H);x.lineTo(0,H);x.fill();
  // court
  x.fillStyle='#f08a4b';x.beginPath();x.moveTo(W*0.18,H*0.6);x.lineTo(W*0.82,H*0.6);x.lineTo(W*1.1,H);x.lineTo(-W*0.1,H);x.fill();
  x.strokeStyle='#ffffffcc';x.lineWidth=m*0.008;
  x.beginPath();x.ellipse(W/2,H*0.6,W*0.18,H*0.09,0,0,Math.PI);x.stroke();
  x.beginPath();x.moveTo(W*0.18,H*0.6);x.lineTo(W*0.82,H*0.6);x.stroke();
  // pole + backboard
  const h=hoop,bw=h.r*3.2,bh=h.r*2.1,by=h.y-bh*0.85;
  x.fillStyle='#5a6470';x.fillRect(h.x-m*0.015,by+bh,m*0.03,H*0.6-(by+bh));
  x.fillStyle='#fff';x.strokeStyle='#2f3b48';x.lineWidth=m*0.012;
  rr(h.x-bw/2,by,bw,bh,m*0.02);x.fill();x.stroke();
  x.strokeStyle='#e63946';x.lineWidth=m*0.01;x.strokeRect(h.x-h.r*0.75,h.y-h.r*1.15,h.r*1.5,h.r*1.0);
  // back of rim
  x.strokeStyle='#c1121f';x.lineWidth=m*0.014;x.beginPath();x.ellipse(h.x,h.y,h.r,h.r*0.28,0,Math.PI,Math.PI*2);x.stroke();
}
function rr(a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}

function netAndRim(){
  const h=hoop,len=h.r*1.5*(1+Math.max(-0.2,net*0.25)),bot=h.r*0.55;
  x.strokeStyle='#ffffff';x.lineWidth=m*0.006;
  const N=8;
  for(let i=0;i<=N;i++){const a=Math.PI*i/N,tx=h.x-Math.cos(a)*h.r,ty=h.y+Math.sin(a)*h.r*0.28,bx=h.x-Math.cos(a)*bot,byy=h.y+len;
    x.beginPath();x.moveTo(tx,ty);x.lineTo(bx,byy);x.stroke();
    if(i<N){const a2=Math.PI*(i+1)/N;x.beginPath();x.moveTo(tx,ty);x.lineTo(h.x-Math.cos(a2)*bot,byy);x.stroke()}}
  for(let k=1;k<=3;k++){const f=k/3,rw=h.r+(bot-h.r)*f;x.beginPath();x.ellipse(h.x,h.y+len*f,rw,rw*0.25,0,0,Math.PI);x.stroke()}
  x.strokeStyle='#e63946';x.lineWidth=m*0.016;x.beginPath();x.ellipse(h.x,h.y,h.r,h.r*0.28,0,0,Math.PI);x.stroke();
}

function drawBall(){
  const b=ball,r=R*b.s*(b.state==='ready'?(0.6+0.4*easeBack(b.grow)):1);
  x.save();x.globalAlpha=b.a;
  if(b.state==='ready'){x.fillStyle='#00000026';x.beginPath();x.ellipse(b.x,b.y+r*0.95,r*0.9,r*0.22,0,0,7);x.fill()}
  x.translate(b.x,b.y);x.rotate(b.rot);
  const g=x.createRadialGradient(-r*0.35,-r*0.35,r*0.1,0,0,r);g.addColorStop(0,'#ffa552');g.addColorStop(1,'#e8641c');
  x.fillStyle=g;x.beginPath();x.arc(0,0,r,0,7);x.fill();
  x.strokeStyle='#5b2a0e';x.lineWidth=Math.max(1.5,r*0.07);
  x.beginPath();x.arc(0,0,r,0,7);x.stroke();
  x.beginPath();x.moveTo(-r,0);x.lineTo(r,0);x.stroke();
  x.beginPath();x.moveTo(0,-r);x.lineTo(0,r);x.stroke();
  x.beginPath();x.arc(-r*1.35,0,r*0.95,-0.75,0.75);x.stroke();
  x.beginPath();x.arc(r*1.35,0,r*0.95,Math.PI-0.75,Math.PI+0.75);x.stroke();
  x.restore();
}
const easeBack=t=>1+2.7*Math.pow(t-1,3)+1.7*Math.pow(t-1,2);

function hint(){
  if(ball.state!=='ready'||idle<2.5)return;
  const t=(idle*1.4)%1,y=start.y-R*1.3-t*m*0.22;
  x.save();x.globalAlpha=Math.sin(t*Math.PI)*0.9;x.fillStyle='#fff';x.strokeStyle='#e8641c';x.lineWidth=m*0.008;
  const s=m*0.05;x.beginPath();x.moveTo(start.x,y-s);x.lineTo(start.x+s,y);x.lineTo(start.x+s*0.4,y);x.lineTo(start.x+s*0.4,y+s);x.lineTo(start.x-s*0.4,y+s);x.lineTo(start.x-s*0.4,y);x.lineTo(start.x-s,y);x.closePath();x.fill();x.stroke();
  x.restore();
}

function confetti(){parts.forEach(p=>{x.save();x.globalAlpha=Math.min(1,p.life);x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.fillRect(-p.w/2,-p.w*0.3,p.w,p.w*0.6);x.restore()})}

function stars(){
  if(cheer<=0)return;const t=1-cheer/1.2;
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2+t*2,d=hoop.r*(1.4+t*1.5);star(hoop.x+Math.cos(a)*d,hoop.y-hoop.r*0.6+Math.sin(a)*d*0.7,m*0.035*(1-t*0.5),1-t)}
}
function star(cx,cy,r,a){x.save();x.globalAlpha=a;x.fillStyle='#ffd23f';x.strokeStyle='#e8a000';x.lineWidth=2;x.beginPath();for(let i=0;i<10;i++){const rr=i%2?r*0.45:r,an=i*Math.PI/5-Math.PI/2;x.lineTo(cx+Math.cos(an)*rr,cy+Math.sin(an)*rr)}x.closePath();x.fill();x.stroke();x.restore()}

function frame(){
  scene();
  const behind=ball.state==='drop'||ball.state==='fall';
  if(behind){drawBall();netAndRim()}else{netAndRim();drawBall()}
  stars();confetti();hint();
}

let last=performance.now();
function loop(now){const dt=Math.min(0.05,(now-last)/1000);last=now;update(dt);frame();requestAnimationFrame(loop)}

addEventListener('resize',layout);
layout();requestAnimationFrame(loop);
}
