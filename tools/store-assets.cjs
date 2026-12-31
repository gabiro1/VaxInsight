// Run from the repo root. Use only guest/demo screenshots, never live user records.
const sharp = require('../frontend/node_modules/sharp');
const fs = require('node:fs');
const out = 'store-assets';
const screens = [
  ['ask','Ask in your own words','Start with a suggested question or write your own.'],
  ['reply','Read the explanation','AI can make mistakes. Check with a clinician.'],
  ['detail','Check the source','Open the original reference behind an article.'],
  ['preferences','Choose what to share','Manage how the assistant uses your questions.'],
  ['home','Explore as a guest','Browse information without creating an account.']
];
const svg = (w,h,inside) => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+inside+'</svg>');
const text = (x,y,size,words,fill,weight=700,anchor='start') =>
  '<text x="'+x+'" y="'+y+'" font-family="Segoe UI" font-size="'+size+'" font-weight="'+weight+'" fill="'+fill+'" text-anchor="'+anchor+'">'+words+'</text>';
const mark = (x,y,s,color) => '<g transform="translate('+x+' '+y+') scale('+s+')" fill="none" stroke="'+color+'" stroke-width="12" stroke-linecap="round"><path d="M8 12L39 82L72 12"/><circle cx="93" cy="12" r="8" fill="'+color+'" stroke="none"/></g>';
const ink='#171713',paper='#fff9ef',orange='#de541e';
const src = name => 'vaxinfo-promo/assets/screenshots/'+name+'.png';
const save = (img,name) => img.flatten({background:paper}).removeAlpha().png().toFile(out+'/'+name+'.png');
async function build(){
  fs.mkdirSync(out,{recursive:true});
  fs.mkdirSync('frontend/public/tour',{recursive:true});
  fs.mkdirSync('mobile/assets',{recursive:true});
  for (const [i,[name,title,sub]] of screens.entries()){
    const dark=i%2===1, bg=dark?'#20251f':paper,fg=dark?paper:ink,accent=dark?'#ffa377':orange;
    const screen = await sharp(src(name)).resize(648,1402,{fit:"fill"}).png().toBuffer();
    const frame = svg(724,1568,\`
      <defs>
        <linearGradient id="rail" x2="1" y2=".09">
          <stop stop-color="#050506"/><stop offset=".018" stop-color="#929292"/><stop offset=".045" stop-color="#29292a"/>
          <stop offset=".18" stop-color="#101011"/><stop offset=".53" stop-color="#555556"/>
          <stop offset=".94" stop-color="#19191a"/><stop offset=".985" stop-color="#8c8c8e"/><stop offset="1" stop-color="#040405"/>
        </linearGradient>
      </defs>
      <g fill="#282829" stroke="#666" stroke-width="2">
        <rect x="3" y="285" width="14" height="69" rx="6"/>
        <rect x="3" y="401" width="14" height="123" rx="6"/>
        <rect x="3" y="550" width="14" height="123" rx="6"/>
        <rect x="707" y="452" width="14" height="195" rx="6"/>
      </g>
      <rect x="10" y="2" width="704" height="1564" rx="116" fill="url(#rail)" stroke="#090909" stroke-width="3"/>
      <rect x="18" y="10" width="688" height="1548" rx="109" fill="#040405" stroke="#5c5b58" stroke-width="2"/>
      <rect x="38" y="30" width="648" height="1508" rx="89" fill="#f3eee3"/>
      <rect x="263" y="45" width="198" height="55" rx="28" fill="#030303"/>
      <circle cx="429" cy="72" r="13" fill="#101115"/><circle cx="429" cy="72" r="8" fill="#10203a"/><circle cx="432" cy="69" r="3" fill="#3d5274"/>
      <rect x="294" y="18" width="136" height="5" rx="3" fill="#232323"/>
      \${text(125,84,30,"9:41","#101010")}
      <path fill="#111" d="M509 82v-7h6v7zm9 0V69h6v13zm9 0V63h6v19zm9 0V57h6v25z"/>
      <path fill="none" stroke="#111" stroke-width="5" d="M553 65q16-14 32 0m-27 7q11-10 22 0m-16 7q5-5 10 0"/>
      <rect x="597" y="61" width="42" height="22" rx="6" fill="none" stroke="#555" stroke-width="2"/>
      <rect x="601" y="65" width="34" height="14" rx="3"/><rect x="641" y="68" width="3" height="8" rx="1"/>
      <rect x="237" y="1516" width="250" height="10" rx="5"/>
    \`);
    const display=await sharp(screen).composite([{input:svg(648,1402,'<path d="M0 0H648V1350Q648 1402 596 1402H52Q0 1402 0 1350Z"/>'),blend:"dest-in"}]).png().toBuffer();
    const phone=await sharp(frame).composite([{input:display,left:38,top:108}]).png().toBuffer();
    const base=svg(1080,1920,
      '<rect width="1080" height="1920" fill="'+bg+'"/>'+
      '<circle cx="540" cy="1370" r="766" fill="'+(dark?'#343f35':'#ffdfc7')+'"/>'+
      '<circle cx="540" cy="1370" r="680" fill="none" stroke="'+accent+'" stroke-width="3"/>'+
      mark(66,49,.52,accent)+text(139,90,48,'VaxInfo',fg)+text(1008,90,34,'0'+(i+1)+'  /  05',fg,600,'end')+
      text(540,196,78,title,fg,700,'middle')+text(540,263,37,sub,fg,400,'middle'));
    await save(sharp(base).composite([{input:phone,left:178,top:311}]),(i+1)+'-'+name);
    await sharp(phone).resize({width:552}).webp({quality:92}).toFile('frontend/public/tour/'+name+'.webp');
  }
  await sharp({create:{width:1350,height:480,channels:3,background:paper}}).composite(
    await Promise.all(screens.map(async ([name],i)=>({input:await sharp(out+'/'+(i+1)+'-'+name+'.png').resize(270).png().toBuffer(),left:i*270,top:0})))
  ).png().toFile('docs/play-preview.png');
  const icon=(size,background)=>svg(size,size,(background?'<rect width="100%" height="100%" fill="'+ink+'"/>':'')+mark(size*.21,size*.255,size*.0058,'#ff8048'));
  await sharp(icon(512,true)).ensureAlpha().png().toFile(out+'/icon.png');
  await sharp(icon(1024,true)).png().toFile('mobile/assets/launch-icon.png');
  await sharp(icon(1024,false)).png().toFile('mobile/assets/launch-foreground.png');
  const card=svg(1024,500,'<rect width="100%" height="100%" fill="'+ink+'"/><circle cx="924" cy="350" r="320" fill="#354137"/><circle cx="924" cy="350" r="270" fill="none" stroke="#fa9466" stroke-width="3"/>'+
    mark(84,92,.8,'#ff8048')+text(190,155,72,'VaxInfo',paper)+text(80,278,53,'Vaccine questions,',paper)+text(80,344,53,'in your own words.',paper)+text(82,414,27,'Education for communities in Rwanda', '#ffad86',400));
  const mini=await sharp('frontend/public/tour/ask.webp').resize({height:450}).png().toBuffer();
  await save(sharp(card).composite([{input:mini,left:706,top:25}]),'feature');
}
build().catch(e=>{console.error(e.message);process.exitCode=1});
