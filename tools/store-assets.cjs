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
    const screen = await sharp(src(name)).resize({height:1476}).png().toBuffer({resolveWithObject:true});
    const w=screen.info.width, x=Math.round((1080-w)/2), y=375;
    const mask=svg(w,1476,'<rect width="100%" height="100%" rx="48"/>');
    const rounded=await sharp(screen.data).composite([{input:mask,blend:'dest-in'}]).png().toBuffer();
    const base=svg(1080,1920,
      '<rect width="1080" height="1920" fill="'+bg+'"/>'+
      '<circle cx="540" cy="1370" r="766" fill="'+(dark?'#343f35':'#ffdfc7')+'"/>'+
      '<circle cx="540" cy="1370" r="680" fill="none" stroke="'+accent+'" stroke-width="3"/>'+
      mark(66,66,.55,accent)+text(139,107,48,'VaxInfo',fg)+text(1008,106,34,'0'+(i+1)+'  /  05',fg,600,'end')+
      text(540,228,78,title,fg,700,'middle')+text(540,299,37,sub,fg,400,'middle')+
      '<rect x="'+(x-16)+'" y="359" width="'+(w+32)+'" height="1508" rx="64" fill="#11120f" stroke="#605c52" stroke-width="3"/>');
    await save(sharp(base).composite([{input:rounded,left:x,top:y}]),(i+1)+'-'+name);
    await sharp(src(name)).resize({width:552}).webp({quality:90}).toFile('frontend/public/tour/'+name+'.webp');
  }
  const icon=(size,background)=>svg(size,size,(background?'<rect width="100%" height="100%" fill="'+ink+'"/>':'')+mark(size*.21,size*.255,size*.0058,'#ff8048'));
  await sharp(icon(512,true)).ensureAlpha().png().toFile(out+'/icon.png');
  await sharp(icon(1024,true)).png().toFile('mobile/assets/launch-icon.png');
  await sharp(icon(1024,false)).png().toFile('mobile/assets/launch-foreground.png');
  const card=svg(1024,500,'<rect width="100%" height="100%" fill="'+ink+'"/><circle cx="924" cy="350" r="320" fill="#354137"/><circle cx="924" cy="350" r="270" fill="none" stroke="#fa9466" stroke-width="3"/>'+
    mark(84,92,.8,'#ff8048')+text(190,155,72,'VaxInfo',paper)+text(80,278,53,'Vaccine questions,',paper)+text(80,344,53,'in your own words.',paper)+text(82,414,27,'Education for communities in Rwanda', '#ffad86',400));
  const mini=await sharp(src('ask')).resize(274).extract({left:0,top:0,width:274,height:436}).png().toBuffer();
  await save(sharp(card).composite([{input:mini,left:662,top:64}]),'feature');
}
build().catch(e=>{console.error(e.message);process.exitCode=1});
