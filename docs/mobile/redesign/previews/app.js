const $=s=>document.querySelector(s);
const phone=$('#phone');
let page=0,index=0,role='Guest',dark=false,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,guides=false,demo=-1;
let timers=[];
function later(fn,ms){timers.push(setTimeout(fn,ms))}
if(window.rive)rive.RuntimeLoader.setWasmUrl('assets/rive.wasm');
function render(next,source){
 timers.forEach(clearTimeout);timers=[];
 burst?.cleanup();burst=null;
 page=next;
 phone.innerHTML=screen(page,index,role);
 const area=$('.scroll-area');
 area.onscroll=()=>$('.app-header').style.height=(72-Math.min(20,area.scrollTop/4))+'px';
 $('#stage-title').textContent=titles[page];
 $('#telemetry').textContent=[role,dark?'Dark':'Light',reduced?'Reduced motion':'Full motion'].join(' · ');
 $('#subnav').innerHTML=[...titles,...demos.map(d=>d[0])].map((t,i)=>`<button data-nav="${i}" class="${i===(demo<0?page:demo+6)?'active':''}">${t}</button>`).join('');
 $('#transport').innerHTML=demo<0?'': '<button class="t-btn primary" id="play">Replay demo</button>';
 $('#details').innerHTML=`<section class="panel"><h2>${demo<0?titles[page]:demos[demo][0]}</h2><p>${demo<0?['Choose a vaccine or a quick action.','Try the BCG question.','Review the sample and give consent.','Look up the sample code.','Open any section to read the saved article.','Try the appearance and motion preferences.'][page]:demos[demo][2]}</p>
 ${demo>=0?'<button class="t-btn primary" id="replay">Replay demo</button>':''}
 <h3>Motion studies</h3>${demos.map(([name,,desc],i)=>`<button class="t-btn" data-nav="${i+6}">${name}</button><p class="panel-sub">${desc}</p>`).join('')}
 <details><summary>Original Home · saved capture</summary><img width="300" src="baseline.png" alt="Original guest Home"></details></section>`;
 if($('form'))$('form').onsubmit=submit;
 transition(source,page);
}
function submit(e){
 e.preventDefault();
 const form=e.target;
 if(page===3){
 form.querySelector('[role=status]').innerHTML=form.querySelector('input').value.trim()==='DEMO-BCG'?'<div class="card">BCG · Community meeting<p class="pill pill-success">Received</p><p>Awaiting review</p></div>':'No sample found. Check the code.';
 return;
 }
 const btn=form.querySelector('button');
 btn.disabled=true;btn.textContent='Submitting…';
 later(()=>{
 form.innerHTML=`<div role="status" class="card"><span class="pill pill-success">${icon('check')} Sample received</span><h2>DEMO-BCG</h2>Sample tracking code</div><button type="button" class="btn-primary" data-page="3">Track narrative</button>`;
 celebrate();
 },1100);
}
function settings(){
 phone.classList.toggle('dark-theme',dark);
 phone.classList.toggle('guides',guides);
 phone.classList.toggle('still',reduced);
 $('#toggle-reduce-motion').textContent='Reduce motion · '+(reduced?'On':'Off');
 for(const b of document.querySelectorAll('.controls-row button')){
 const active=b.dataset.role?b.textContent===role:({'theme-dark':dark,'theme-light':!dark,'toggle-annotations':guides,'toggle-reduce-motion':reduced})[b.id];
 b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);
 }
 render(page);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.nav!=null){
 const i=Number(b.dataset.nav);index=0;demo=i<6?-1:i-6;
 return demo<0?render(i):play(demo);
 }
 if(['play','replay'].includes(b.id))return play(demo);
 if(b.dataset.page!=null){
 index=Number(b.dataset.index||0);
 const nodes=[b,b.querySelector('.well-icon'),b.querySelector('strong')].filter(Boolean);
 return render(+b.dataset.page,nodes.map(n=>n.getBoundingClientRect()));
 }
 if(b.classList.contains('acc-head')&&!b.dataset.setting){
 const open=b.getAttribute('aria-expanded')==='true';
 b.setAttribute('aria-expanded',!open);b.nextElementSibling.inert=open;return;
 }
 if(b.id==='question'){
 $('#answer').innerHTML=`<p class="bubble user">${b.textContent}</p><div class="bubble assistant">${esc(shelf[0].detail)}</div>`;
 b.remove();return;
 }
 if(b.dataset.role)role=b.textContent;
 else if(b.id.startsWith('theme-'))dark=b.id==='theme-dark';
 else if(b.dataset.setting==='theme')dark=!dark;
 else if(b.id==='toggle-reduce-motion'||b.dataset.setting==='motion')reduced=!reduced;
 else if(b.id==='toggle-annotations')guides=!guides;
 else return;
 settings();
});
settings();
