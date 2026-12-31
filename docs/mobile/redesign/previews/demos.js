const demos=[
 ['A · Vaccine details',0,'Select BCG. The card expands into the detail surface while its icon and title move to their new positions.'],
 ['B · Ask',0,'Tap Ask VaxInfo. A circular mask grows from the button into the conversation. Select the suggested question for a sample response.'],
 ['C · Submission',2,'Consent and submit. A simulated request shows progress, then a receipt and a one-time Rive burst. No server is contacted.'],
 ['D · Scroll',0,'Scroll down to compact the header, then return to the top. Header height follows scroll distance.'],
 ['E · Expand',4,'Select Overview. A grid row expands to the measured text height and the arrow rotates. Select again to close.']
];
let burst;
function celebrate(){
 if(reduced || !window.rive || location.protocol==='file:') return;
 const canvas=document.createElement('canvas');
 canvas.width=390; canvas.height=600;
 canvas.style='position:absolute;inset:0;pointer-events:none;z-index:50';
 phone.append(canvas);
 const player=new rive.Rive({src:'assets/confetti.riv',canvas,autoplay:true,stateMachine:'State Machine 1',
 onLoad(){
 if(!canvas.isConnected)return;
 player.stateMachineInputs('State Machine 1').find(i=>i.name==='Trigger explosion')?.fire();
 later(()=>{player.cleanup();canvas.remove();burst=null},1600);
 }});
 burst=player;
}
function transition(source,page){
 if(!source||reduced)return;
 const target=phone.querySelector('.destination');
 if(target && source.length===3){
 [target,target.querySelector('.well-icon'),target.querySelector('strong')].forEach((el,i)=>{
 const a=source[i],b=el.getBoundingClientRect();
 const dx=a.x-b.x,dy=a.y-b.y;
 if(!i){
 const ghost=document.createElement('div');
 ghost.className='card';
 ghost.style=`position:absolute;pointer-events:none;left:${b.x-phone.getBoundingClientRect().x}px;top:${b.y-target.parentElement.getBoundingClientRect().y}px;width:${b.width}px;height:${b.height}px;transform-origin:top left;z-index:10`;
 target.parentElement.append(ghost);
 ghost.animate([{transform:`translate(${dx}px,${dy}px) scale(${a.width/b.width},${a.height/b.height})`},{transform:'none',opacity:0}],{duration:380,easing:'ease-out'}).onfinish=()=>ghost.remove();
 }else{
 el.style='position:relative;z-index:12;display:inline-flex';
 el.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:380,easing:'ease-out'});
 }
 });
 }else if(page===1){
 const r=source[0],p=phone.getBoundingClientRect();
 const at=`${r.x+r.width/2-p.x}px ${r.y+r.height/2-p.y}px`;
 phone.firstElementChild.animate([{clipPath:`circle(10px at ${at})`},{clipPath:`circle(1000px at ${at})`}],380);
 }else phone.firstElementChild.animate([{opacity:.4},{opacity:1}],180);
}
function play(i){
 render(demos[i][1]);
 const area=phone.querySelector('.scroll-area');
 later(()=>{
 if(i===0)phone.querySelector('.knowledge-card').click();
 if(i===1)phone.querySelector('.btn-primary').click();
 if(i===2){phone.querySelector('[type=checkbox]').click();phone.querySelector('form').requestSubmit()}
 if(i===3){
 const scroll=top=>area.scrollTo({top,behavior:reduced?'instant':'smooth'});
 scroll(380);later(()=>scroll(0),1300);
 }
 if(i===4)phone.querySelector('.acc-head').click();
 },600);
}


