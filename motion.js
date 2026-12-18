// Independent presentation layer. No financial state or storage access.
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 901px)');
  const clamp = n => Math.max(0, Math.min(1, n));
  const running = new Set();

  // Analytical step response of m*x'' + c*x' + k*(x-target) = 0.
  // Pre-sample for WAAPI so a spring can run without a JS frame loop.
  const mass = .8, stiffness = 360, damping = 26;
  const decay = damping / (2 * mass);
  const freq = Math.sqrt(stiffness / mass - decay ** 2);
  function response(t) {
    return 1 - Math.exp(-decay*t) * (Math.cos(freq*t) + decay/freq*Math.sin(freq*t));
  }
  const samples = Array.from({length:51}, (_, i) => i === 50 ? 1 : response(i / 120));
  function spring(el, frame, options = {}) {
    if (reduced.matches || !el.animate) return null;
    const animation = el.animate(samples.map(frame), {duration:420, ...options});
    running.add(animation);
    animation.finished.then(() => running.delete(animation), () => running.delete(animation));
    return animation;
  }
  function decor(name) {
    const node = document.createElement('span');
    node.className = name;
    node.setAttribute('aria-hidden','true');
    return node;
  }

  // One movable selection surface per group, including regenerated calendar grids.
  function indicator(host, selector) {
    const pill = decor('glider');
    let previous, motion;
    function move() {
      const item = host.querySelector(selector);
      if (!item || !item.offsetWidth) {
        previous = null;
        pill.hidden = true;
        return;
      }
      const next = [item.offsetLeft,item.offsetTop,item.offsetWidth,item.offsetHeight];
      if (pill.parentNode !== host) host.append(pill);
      pill.hidden = false;
      host.classList.add('gliding');
      if (previous && previous.every((n,i) => n === next[i])) return;
      const matrix = new DOMMatrixReadOnly(getComputedStyle(pill).transform);
      const origin = [matrix.e,matrix.f,matrix.a*100,matrix.d*44];
      const place = ([x,y,w,h]) => 'translate3d('+x+'px,'+y+'px,0) scale('+w/100+','+h/44+')';
      motion?.cancel();
      pill.style.transform = place(next);
      if (previous) {
        motion = spring(pill, p => ({transform:place(next.map((v,i) => origin[i]+(v-origin[i])*p))}));
      }
      previous = next;
    }
    const observer = new MutationObserver(move);
    observer.observe(host, {subtree:true,childList:true,attributes:true,attributeFilter:['aria-current','aria-pressed']});
    new ResizeObserver(move).observe(host);
    move();
  }
  indicator($('nav'), '[aria-current]');
  indicator($('.tabs'), '.tab.active');
  indicator($('#vkgrid'), '.selected');
  indicator($('#vkhgrid'), '.selected');

  // Cross-fade a fixed 8px optical veil. Do not tween a blur radius.
  const entrances = new WeakMap();
  function reveal(el, delay=0) {
    if (reduced.matches || !el.animate) return;
    entrances.get(el)?.cancel();
    const veil = decor('veil');
    el.append(veil);
    const opts = {delay,fill:'backwards'};
    const focus = spring(veil, p => ({opacity:clamp(1-p)}),opts);
    focus.finished.then(() => veil.remove(), () => veil.remove());
    entrances.set(el,spring(el,p => ({
      transform:'translate3d(0,'+12*(1-p)+'px,0)', opacity:clamp(p)
    }),opts));
  }
  const seen = new IntersectionObserver(entries => {
    let i = 0;
    for (const {target,isIntersecting} of entries) {
      if (isIntersecting && target.offsetWidth) {
        seen.unobserve(target);
        reveal(target, Math.min(i++,6)*52);
      }
    }
  },{rootMargin:'0px 0px 48px'});
  function enterPage() {
    seen.disconnect();
    const page = $('.page:not([hidden])');
    page.querySelectorAll('.page-heading,.hero,.card').forEach(el => seen.observe(el));
    hideHint();
    clearPointer();
    scheduleScroll();
  }

  const lens=$('.lens'), dial=$('.dial'), sky=$('.cosmos');
  function locateLens() {
    const container=$('#ozet').classList.contains('unplanned') ? sky : dial;
    if (lens.parentNode!==container) container.append(lens);
  }
  new MutationObserver(locateLens).observe($('#ozet'),{attributeFilter:['class']});
  locateLens();
  $('#v7overview').addEventListener('milestone',() => {
    const done=document.querySelectorAll('.v7mile.done');
    if (done.length) spring(done[done.length-1],p => ({
      transform:'scale('+(.85+.15*p)+')',opacity:clamp(p)
    }));
  });

  const dialog = $('#vkdialog');
  let closing = null, opening = null;
  const sheet = p => ({
    transform:'translate3d(0,'+(1-p)*(desktop.matches ? 18 : 58)+'px,0) scale('+(.97+.03*p)+')',
    opacity:clamp(p)
  });
  new MutationObserver(() => {
    if (dialog.open) opening = spring(dialog,sheet);
  }).observe(dialog,{attributes:true,attributeFilter:['open']});
  function dismiss(event,value) {
    if (reduced.matches || !dialog.animate) return;
    event.preventDefault();
    if (closing) return;
    opening?.cancel();
    closing = spring(dialog,p => sheet(1-p),{duration:220});
    // Preserve the original dialog return value and the native close handler.
    const complete = () => {
      closing = null;
      if (dialog.open) dialog.close(value);
    };
    closing.finished.then(complete,complete);
  }
  dialog.addEventListener('submit',event => dismiss(event,event.submitter?.value || 'cancel'));
  dialog.addEventListener('cancel',event => dismiss(event,'cancel'));
  const toast = $('#toast');
  new MutationObserver(() => {
    if (!toast.classList.contains('hidden')) spring(toast,p => ({
      transform:'translate3d(-50%,'+14*(1-p)+'px,0)',opacity:clamp(p)
    }));
  }).observe(toast,{attributeFilter:['class'],childList:true});

  const help = $('.help'), hint = $('#hint');
  const tips = {
    ozet:'Borç tutarı, planın ilerleyişine göre hesaplanan bir tahmindir. Gerçek ödemelerini Ödemeler sekmesinde takip edebilirsin.',
    analiz:'Günlük plan, seçtiğin tarihler arasındaki tahmini azalmayı gösterir. Başlangıç senaryosu kayıtlarını değiştirmez.',
    kasa:'Aktarılabilir tutar, birikiminin henüz kasaya taşımadığın kısmıdır. Aktarımları kasa hareketlerinden geri alabilirsin.',
    odemeler:'Bir ödemeyi ödendi olarak işaretlediğinde geçmişe eklenir. Tekrarlayan kayıtlarda bir sonraki vade otomatik hesaplanır.',
    ayarlar:'Planı yeniden kaydetmek sayacı başlangıç borcuyla başlatır. Verilerini korumak için önce JSON yedeği indirebilirsin.'
  };
  let hintMotion;
  function hideHint() {
    hintMotion?.cancel();
    hint.hidden = true;
    help.setAttribute('aria-expanded','false');
  }
  help.addEventListener('click', () => {
    if (!hint.hidden) return hideHint();
    hint.textContent = tips[$('.page:not([hidden])').id];
    help.setAttribute('aria-expanded','true');
    hint.hidden = false;
    hintMotion = spring(hint,p => ({transform:'scale('+(.92+.08*p)+')',opacity:clamp(p)}));
  });
  document.addEventListener('pointerdown',e => {
    if (!hint.contains(e.target) && !help.contains(e.target)) hideHint();
  });
  help.addEventListener('blur',hideHint);
  document.addEventListener('keydown',e => { if (e.key==='Escape') hideHint(); });

  // Independent additive press and magnetic transforms on the same control.
  const interactive = 'button:not(:disabled),a[href],label[for],select,input:not(:disabled)';
  let pressed;
  function release() {
    if (!pressed) return;
    const {el,animation} = pressed;
    animation.cancel();
    pressed = null;
    spring(el,p => ({transform:'scale('+(.972+.028*p)+')'}), {composite:'add'});
  }
  function press(target) {
    const el = target.closest(interactive);
    if (!el || reduced.matches || !el.animate) return;
    release();
    const animation = spring(el,p => ({transform:'scale('+(1-.028*p)+')'}),
      {composite:'add',duration:155,fill:'forwards'});
    pressed = {el,animation};
  }
  document.addEventListener('pointerdown',e => { if (e.button===0) press(e.target); },{passive:true});
  for (const type of ['pointerup','pointercancel','keyup','blur']) window.addEventListener(type,release);
  document.addEventListener('keydown',e => {
    if (!e.repeat && ['Enter',' '].includes(e.key) && e.target.closest('a,button')) press(e.target);
  });

  // Fixed gradient textures track the pointer. Read layout first, write once per frame.
  const surfaces = '.card,.hero,.btn,.help,.vkdate,.new-record,.vkquick button,.vkcalhead button,nav,.tabs';
  const magnets = '.primary,.light,.funds .btn,.vault .good,.help';
  const light = new WeakMap();
  let point, lastLights = [], chosen = null, raf = 0, lastTime = 0;
  const axes = new Map();
  function clearPointer() {
    if (!point && !axes.size && !lastLights.length) return;
    point = {clear:true};
    schedulePointer();
  }
  function schedulePointer() {
    if (!raf) raf = requestAnimationFrame(track);
  }
  function spot(el,on) {
    if (!light.has(el)) {
      const layers = [decor('shine'),decor('edge')];
      el.append(...layers);
      light.set(el,layers);
    }
    for (const layer of light.get(el)) {
      const from = Number(getComputedStyle(layer).opacity);
      layer.getAnimations().forEach(a => a.cancel());
      layer.style.opacity = on ? '1' : '0';
      spring(layer,p => ({opacity:clamp(from+(Number(on)-from)*p)}));
    }
  }
  function track(time) {
    raf = 0;
    const dt = Math.min((time-lastTime)/1000 || .016,.04);
    lastTime = time;
    const active = [];
    let dx=0,dy=0;
    chosen=null;
    if (point && (point.clear || !reduced.matches)) {
      const {x,y,target} = point;
      for (let el=target?.closest(surfaces); el; el=el.parentElement?.closest(surfaces)) {
        const rect = el.getBoundingClientRect();
        active.push({el,x:x-rect.left,y:y-rect.top});
      }
      const candidates = point.clear ? [] : (dialog.open ? dialog : document).querySelectorAll(magnets);
      for (const el of candidates) {
        if (!el.offsetWidth) continue;
        const box = el.getBoundingClientRect();
        const a=x-box.left-box.width/2, b=y-box.top-box.height/2;
        const gap=Math.hypot(Math.max(0,Math.abs(a)-box.width/2),Math.max(0,Math.abs(b)-box.height/2));
        if (gap>=34) continue;
        const pull=(1-gap/34)**2;
        dx=4.5*Math.tanh(a/46)*pull;
        dy=3.5*Math.tanh(b/29)*pull;
        chosen=el;
        break;
      }
      point=null;
      if (chosen) axes.set(chosen,axes.get(chosen)||{x:0,y:0,vx:0,vy:0});
      for (const [el,axis] of axes) {
        axis.tx=el===chosen ? dx : 0;
        axis.ty=el===chosen ? dy : 0;
      }
      for (const {el} of lastLights) if (!active.some(item=>item.el===el)) spot(el,false);
      for (const {el,x,y} of active) {
        if (!lastLights.some(item=>item.el===el)) spot(el,true);
        for (const layer of light.get(el)) {
          layer.style.setProperty('--mouse-x',x+'px');
          layer.style.setProperty('--mouse-y',y+'px');
        }
      }
      lastLights = active;
    }
    for (const [el,a] of axes) {
      const steps=Math.ceil(dt*120), h=dt/steps;
      for (let i=0;i<steps;i++) {
        a.vx+=((a.tx-a.x)*stiffness-damping*a.vx)*h/mass;
        a.vy+=((a.ty-a.y)*stiffness-damping*a.vy)*h/mass;
        a.x+=a.vx*h; a.y+=a.vy*h;
      }
      const settled=Math.hypot(a.tx-a.x,a.ty-a.y,a.vx/20,a.vy/20)<.015;
      if (settled && !a.tx && !a.ty) {
        el.style.removeProperty('transform');
        axes.delete(el);
      } else {
        el.style.transform='translate3d('+a.x+'px,'+a.y+'px,0)';
        if (!settled) schedulePointer();
      }
    }
  }
  document.addEventListener('pointermove', event => {
    if (event.pointerType!=='mouse' || reduced.matches) return;
    point={target:event.target,x:event.clientX,y:event.clientY};
    schedulePointer();
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',clearPointer);
  window.addEventListener('blur',clearPointer);

  const meter=$('.reading'),frost=$('.frost'),brand=$('.brand'),cosmos=$('.cosmos');
  const tools=[$('.clock'),help,$('nav')];
  let scrollFrame=0;
  function scheduleScroll() {
    if (!scrollFrame) scrollFrame=requestAnimationFrame(() => {
      scrollFrame=0;
      const y=Math.max(0,window.scrollY);
      const range=document.documentElement.scrollHeight-innerHeight;
      const p=reduced.matches ? 0 : 1-Math.exp(-y/65);
      meter.style.transform='scaleX('+(range>0 ? clamp(y/range) : 0)+')';
      frost.style.opacity=.5+.5*p;
      frost.style.transform='scaleY('+(1-.14*p)+')';
      brand.style.transform='translateY('+(-5*p)+'px) scale('+(1-.09*p)+')';
      for (const el of tools) el.style.translate=el.tagName==='NAV' && !desktop.matches ? '' : '0 '+(-5*p)+'px';
      cosmos.style.transform='translate3d(0,'+(reduced.matches ? 0 : Math.min(18,y*.065))+'px,0)';
    });
  }
  window.addEventListener('scroll',() => { clearPointer();scheduleScroll(); },{passive:true});
  window.addEventListener('resize',scheduleScroll);
  new ResizeObserver(scheduleScroll).observe($('main'));
  reduced.addEventListener('change',() => {
    if (reduced.matches) {
      release();
      for (const animation of running) animation.cancel();
      for (const el of axes.keys()) el.style.removeProperty('transform');
      axes.clear();
      clearPointer();
    }
    scheduleScroll();
  });
  window.addEventListener('hashchange',enterPage);
  enterPage();
})();
