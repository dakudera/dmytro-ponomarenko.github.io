/* Dependency-free progressive enhancement. All motion is optional. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const active = new Set();
  let printing = false;
  const motionAllowed = () => !reduced.matches && !printing;
  function animate(element, frames, options) {
    if (!motionAllowed()) return null;
    const animation = element.animate(frames, options);
    active.add(animation);
    const cleanup = () => active.delete(animation);
    animation.addEventListener('finish', cleanup, {once:true});
    animation.addEventListener('cancel', cleanup, {once:true});
    return animation;
  }
  function settle() { [...active].forEach(a => a.finish()); }
  reduced.addEventListener('change', () => { settle(); updateScroll(); });
  let printClosed=[];
  addEventListener('beforeprint', () => {
    printing=true; settle();
    printClosed=[...document.querySelectorAll('details:not([open])')];
    printClosed.forEach(d=>d.open=true);
  });
  addEventListener('afterprint', () => {
    printClosed.forEach(d=>d.open=false); printClosed=[];
    printing=false; updateScroll();
  });

  // Counts describe the existing document, never unverified professional results.
  const timeline = document.querySelector('.timeline');
  const projects = document.querySelector('#projects');
  const stats = document.createElement('div');
  stats.className = 'experience-stats';
  const values = [
    [timeline.querySelectorAll('article').length, 'experience entries'],
    [projects.children.length, 'engineering cases'],
    [Object.keys(skills).length, 'skill categories']
  ];
  stats.innerHTML = values.map(([n,label]) => `<span><strong aria-hidden="true" data-count="${n}">${n}</strong><span class="stat-label">${label}</span></span>`).join('');
  // Expose each complete statistic once, without announcing counter frames.
  [...stats.children].forEach((s,i) => { s.setAttribute('aria-label', `${values[i][0]} ${values[i][1]}`); s.setAttribute('role','img'); });
  timeline.before(stats);

  const reveal = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const element = entry.target;
      if (motionAllowed()) {
        const siblings = [...element.parentElement.children].filter(n => n.tagName === element.tagName);
        animate(element, [{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:480,delay:(Math.max(0,siblings.indexOf(element)) % 3)*65,easing:'cubic-bezier(.2,.7,.2,1)'});
      }
      reveal.unobserve(element);
    });
  }, {threshold:.08});
  document.querySelectorAll('section>.eyebrow,section>h2,article,.architecture-demo').forEach(el => {el.classList.add('reveal-target');reveal.observe(el);});
  const counterObserver = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    counterObserver.disconnect();
    if (!motionAllowed()) return;
    const counters = [...stats.querySelectorAll('[data-count]')];
    const start = performance.now();
    function tick(now) {
      const progress = motionAllowed() ? Math.min(1,(now-start)/750) : 1;
      counters.forEach(el => el.textContent = Math.round(Number(el.dataset.count)*(1-Math.pow(1-progress,3))));
      if (progress<1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  counterObserver.observe(stats);

  const progress = document.createElement('div');
  progress.className = 'scroll-progress';progress.setAttribute('aria-hidden','true');document.body.prepend(progress);
  let scrollFrame = 0;
  function updateScroll() {
    scrollFrame = 0;
    const max = document.documentElement.scrollHeight-innerHeight;
    progress.style.transform = `scaleX(${max>0 ? Math.min(1,Math.max(0,scrollY/max)) : 0})`;
    const rect = timeline.getBoundingClientRect();
    timeline.style.setProperty('--timeline-progress', Math.min(1,Math.max(0,(innerHeight*.72-rect.top)/rect.height)));
  }
  function scheduleScroll() {if (!scrollFrame) scrollFrame=requestAnimationFrame(updateScroll);}
  addEventListener('scroll',scheduleScroll,{passive:true});addEventListener('resize',scheduleScroll);
  new ResizeObserver(scheduleScroll).observe(document.querySelector('main'));
  updateScroll();

  document.querySelectorAll('.timeline article,#projects article').forEach(card => {
    let frame=0;
    card.addEventListener('pointermove',e => {
      if (!finePointer.matches || !motionAllowed() || frame) return;
      frame=requestAnimationFrame(() => {const r=card.getBoundingClientRect();card.style.setProperty('--spot-x',`${e.clientX-r.left}px`);card.style.setProperty('--spot-y',`${e.clientY-r.top}px`);frame=0;});
    },{passive:true});
  });

  // Retain native details semantics and keyboard handling; animate the measured height.
  const detailAnimations = new Map();
  document.querySelectorAll('details').forEach(details => {
    const summary=details.querySelector('summary');
    summary.addEventListener('click',event => {
      if (!motionAllowed()) return;
      event.preventDefault();
      const previous=detailAnimations.get(details);
      const opening=previous ? !previous.opening : !details.open;
      const from=details.getBoundingClientRect().height;
      if(previous) {previous.animation.onfinish=null;previous.animation.cancel();}
      details.style.height='';details.style.overflow='hidden';
      let to;
      if(opening) {details.open=true;to=details.getBoundingClientRect().height;}
      else {details.open=false;to=details.getBoundingClientRect().height;details.open=true;}
      const animation=animate(details,[{height:`${from}px`},{height:`${to}px`}],{duration:260,easing:'cubic-bezier(.2,.7,.2,1)'});
      detailAnimations.set(details,{animation,opening});
      animation.onfinish=() => {details.open=opening;details.style.height='';details.style.overflow='';detailAnimations.delete(details);};
    });
  });

  // FLIP animates visible cards from their old positions; no clones or duplicate content.
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.setAttribute('aria-pressed',String(button.classList.contains('active')));
    button.onclick=() => {
      const cards=[...projects.children];
      cards.forEach(card => card.getAnimations().forEach(a => a.finish()));
      const before=new Map(cards.filter(c=>!c.hidden).map(c=>[c,c.getBoundingClientRect()]));
      document.querySelectorAll('[data-filter]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});
      cards.forEach(card=>{card.hidden=button.dataset.filter!=='All' && card.dataset.type!==button.dataset.filter;});
      cards.filter(c=>!c.hidden).forEach(card=>{
        reveal.unobserve(card);
        const old=before.get(card), next=card.getBoundingClientRect();
        animate(card,old ? [{transform:`translate(${old.left-next.left}px,${old.top-next.top}px)`},{transform:'translate(0,0)'}] : [{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing:'cubic-bezier(.2,.7,.2,1)'});
      });
      scheduleScroll();
    };
  });

  const demo=document.querySelector('.architecture-demo');
  demo.insertAdjacentHTML('afterbegin','<svg class="telemetry" viewBox="0 0 520 600" preserveAspectRatio="none" aria-hidden="true"><path d="M0 65H150L180 95H520M0 510H260L290 480H520M35 0V600M480 0V600"/><path class="telemetry-trace" d="M0 65H150L180 95H520M0 510H260L290 480H520"/></svg>');
  const pause=document.createElement('button');pause.className='motion-control';pause.type='button';pause.textContent='Pause diagram motion';pause.setAttribute('aria-pressed','false');demo.append(pause);
  pause.onclick=()=>{const paused=demo.classList.toggle('motion-paused');pause.setAttribute('aria-pressed',String(paused));pause.textContent=paused?'Resume diagram motion':'Pause diagram motion';};
  let parallaxFrame=0;
  demo.addEventListener('pointermove',e=>{
    if(!motionAllowed()||!finePointer.matches||parallaxFrame)return;
    parallaxFrame=requestAnimationFrame(()=>{const r=demo.getBoundingClientRect();demo.style.setProperty('--parallax-x',`${((e.clientX-r.left)/r.width-.5)*8}px`);demo.style.setProperty('--parallax-y',`${((e.clientY-r.top)/r.height-.5)*8}px`);parallaxFrame=0;});
  },{passive:true});
  demo.addEventListener('pointerleave',()=>{cancelAnimationFrame(parallaxFrame);parallaxFrame=0;demo.style.setProperty('--parallax-x','0px');demo.style.setProperty('--parallax-y','0px');});
  let diagramVisible=true;
  const syncIdle=()=>demo.classList.toggle('motion-idle',!diagramVisible||document.hidden);
  new IntersectionObserver(entries=>{diagramVisible=entries[0].isIntersecting;syncIdle();}).observe(demo);
  document.addEventListener('visibilitychange',syncIdle);
})();
