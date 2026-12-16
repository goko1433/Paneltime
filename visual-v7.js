/* V7 visual layer; V6 finance engine remains authoritative. */
(function(){
'use strict';
const by=id=>document.getElementById(id);
const put=(id,v)=>{const e=by(id);if(e&&e.textContent!==v)e.textContent=v};
let lastPlan=null,lastMilestone=null,chartKey='';
const levels=[10,25,50,75,100];
function graph(history,c){
 const canvas=by('v7plot'),w=canvas.clientWidth||300,h=168,dpr=Math.min(3,window.devicePixelRatio||1);
 const key=JSON.stringify([history,w,dpr]);if(key===chartKey)return;chartKey=key;
 canvas.width=Math.round(w*dpr);canvas.height=h*dpr;const ctx=canvas.getContext('2d');if(!ctx)return;ctx.scale(dpr,dpr);
 const pad={l:12,r:14,t:20,b:24},cw=w-pad.l-pad.r,ch=h-pad.t-pad.b;
 const max=Math.max(1e-12,...history.map(x=>Number(x.speed)||0));
 ctx.strokeStyle='#eee8f1';for(let i=0;i<4;i++){let y=pad.t+ch*i/3;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke()}
 if(!history.length){ctx.fillStyle='#756b82';ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillText('Henüz hız kaydı yok',w/2,h/2);return}
 const points=history.map((x,i)=>({x:history.length===1?w/2:pad.l+i*cw/(history.length-1),y:pad.t+ch*(1-Math.max(0,x.speed)/max)}));
 if(points.length>1){const g=ctx.createLinearGradient(0,pad.t,0,h);g.addColorStop(0,'#b04ba54d');g.addColorStop(1,'#b04ba500');ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.lineTo(points.at(-1).x,h-pad.b);ctx.lineTo(points[0].x,h-pad.b);ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle='#98408f';ctx.lineWidth=2.8;ctx.lineJoin='round';ctx.stroke()}
 points.forEach((p,i)=>{ctx.beginPath();ctx.arc(p.x,p.y,i===points.length-1?5:3,0,Math.PI*2);ctx.fillStyle=i===points.length-1?'#98408f':'#c58abb';ctx.fill()});
}
function refresh(){
 const f=db.finance,c=f.currency,r=remaining(),p=f.initial>0?Math.max(0,Math.min(100,(f.initial-r)/f.initial*100)):0,s=secondRate();
 put('v7amount',money(r,c));put('v7percent',num(p,2)+'%');put('v7saved',money(reduced(),c));put('v7speed',money(s,c,8));put('v7day',money(s*86400,c));put('v7live',!f.initial?'PLAN':r<=0?'BİTTİ':Date.now()<f.lastAccrual?'BEKLİYOR':'CANLI');
 by('v7ring').setAttribute('stroke-dasharray',(p*2*Math.PI*49/100)+' '+(2*Math.PI*49));
 const reached=levels.filter(x=>p>=x).length,plan=f.planId||f.startedAt;
 by('v7milestones').querySelectorAll('.v7mile').forEach((e,i)=>e.classList.toggle('done',i<reached));
 if(lastPlan===plan&&lastMilestone!==null&&reached>lastMilestone){const e=by('v7overview');e.classList.remove('v7celebrate');void e.offsetWidth;e.classList.add('v7celebrate')}
 lastPlan=plan;lastMilestone=reached;
 const next=levels[reached];put('v7next',!f.initial?'Plan oluşturduğunda hedeflerin burada görünecek.':next?'Sonraki hedef %'+next+' · '+money(Math.max(0,f.initial*next/100-reduced()),c)+' kaldı':'Tebrikler! Plan tamamlandı.');
 const hist=(Array.isArray(f.speedHistory)?f.speedHistory:[]).filter(x=>x.currency===c&&Number.isFinite(x.speed)&&x.speed>=0),first=hist[0],last=hist[hist.length-1];
 put('v7first',first?money(first.speed,c,8):'—');put('v7last',last?money(last.speed,c,8):'—');put('v7mult',first&&first.speed>0&&last?num(last.speed/first.speed,2)+'×':'—');put('v7plotnote',hist.length+' gerçek plan kaydı · '+c+' · kayıt sırasına göre');graph(hist,c);
}
function loop(){if(!document.hidden)refresh()}
refresh();setInterval(loop,250);window.addEventListener('resize',()=>{chartKey='';loop()});
document.querySelectorAll('[data-v7jump]').forEach(b=>b.addEventListener('click',()=>{const target=by(b.dataset.v7jump);if(target)target.scrollIntoView({block:'start'})}));
})();