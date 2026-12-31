const {icon,esc}=PX;
const shelf=VAX_REAL_DATA.shelf;
const titles=['Home','Ask VaxInfo','Submit narrative','Track narrative','Vaccine details','Profile'];
const names=['home','chat','file','track','syringe','user'];
const well=i=>`<span class="well-icon">${icon(names[i])}</span>`;
function vaccine(item,i){
 return `<button class="card knowledge-card" data-page="4" data-index="${i}">
 <span class="kc-top">${well(4)}<span style="flex:1"><strong class="h-section">${esc(item.vaccine)}</strong><br><span class="body">${esc(item.topic)}</span></span>${icon('chevronRight')}</span></button>`;
}
function accordion(label,text){
 return `<div class="acc-card"><button class="acc-head h-card" aria-expanded="false">${label}${icon('chevronDown')}</button><div class="reveal" inert><div class="acc-body-wrap"><div class="acc-body body">${esc(text)}</div></div></div></div>`;
}
function content(page,item,role){
 switch(page){
 case 0:return `<div class="ink-hero"><div class="h-section">Questions about vaccines?</div><p class="body">Explore vaccine information for Rwanda.</p><button class="btn-primary" data-page="1">${icon('chat')} Ask VaxInfo ${icon('arrowRight')}</button></div>
 <h2 class="h-section">Narratives</h2><div class="quick-grid">${[2,3].map(i=>`<button class="quick-card h-card" data-page="${i}">${well(i)}${titles[i]}</button>`).join('')}</div>
 <h2 class="h-section">Vaccine information</h2>${shelf.map(vaccine).join('')}`;
 case 1:return `<div class="bubble assistant">What would you like to know about vaccines?</div><button class="card h-card" id="question">How is BCG administered?</button><div id="answer"></div><p class="meta">Select the sample question to preview a reply from the saved knowledge library.</p>`;
 case 2:return `<form class="stack"><label>Vaccine category<input required value="BCG"></label><label>Source or context<input required value="Community meeting"></label><label>Narrative<textarea required rows="4">Someone asked how BCG is given.</textarea></label><label><input type="checkbox" required> I agree to submit this sample for review.</label><button class="btn-primary">Submit narrative</button><small>Simulation only. No data will be sent.</small></form>`;
 case 3:return `<form class="stack"><label>Tracking code<input required value="DEMO-BCG"></label><button class="btn-primary">Check status</button><small>Use DEMO-BCG to preview a sample case.</small><div role="status"></div></form>`;
 case 4:return `<div class="card destination"><div class="brand-mini">${well(4)}<strong class="h-section">${esc(item.vaccine)}</strong></div><p class="body">${esc(item.topic)}</p></div><br>${accordion('Overview',item.detail)}${accordion('Practical note',item.practical_note)}${accordion('Evidence',item.evidence_status)}`;
 case 5:return `<div class="brand-mini">${well(5)}<span class="h-section">${role}</span></div><h2 class="h-section">Preferences</h2><div class="card"><button class="acc-head" data-setting="theme">${icon('moon')} Dark theme <b>${dark?'On':'Off'}</b></button><button class="acc-head" data-setting="motion">${icon('settings')} Reduce motion <b>${reduced?'On':'Off'}</b></button></div><h2 class="h-section">Your activity</h2><button class="card knowledge-card h-card" data-page="3">Track narrative</button>`;
 }}
function screen(page,index,role){
 return `<div class="screen-root"><header class="app-header"><button data-page="0" class="brand-mini">${icon(page?'arrowLeft':'shield')} VaxInfo</button><button data-page="5">${role} ${icon('user')}</button></header>
 <div class="scroll-area"><h1 class="h-title">${page?titles[page]:'Welcome'}</h1>${content(page,shelf[index],role)}</div>
 <nav class="tab-bar">${[0,4,1,2,5].map(i=>`<button aria-label="${titles[i]}" class="tab-item ${page===i?'active':''}" data-page="${i}">${icon(names[i])}<span class="tab-label">${['Home','Ask','Submit','','Vaccines','Profile'][i]}</span></button>`).join('')}</nav></div>`;
}
