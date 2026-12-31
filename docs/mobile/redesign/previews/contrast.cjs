const fs = require('node:fs');
global.window = {};
require('./icons.js');
const css = fs.readFileSync(__dirname + '/styles.css','utf8');
const pairs = ['accent-ink/accent','accent-text/bg','accent-text/accent-bg','success/success-bg','warning/warning-bg','error/error-bg','info/info-bg','text-muted/bg'];
for(const selector of [':root','.dark-theme']){
  const block = css.split(selector+' {')[1].split('}')[0];
  const colors = Object.fromEntries([...block.matchAll(/--([\w-]+): (#[\da-f]{6})/gi)].map(([,key,value])=>[key,value]));
  for(const pair of pairs){
    const ratio = window.PX.contrastRatio(...pair.split('/').map(key=>colors[key]));
    console.log(selector,pair,ratio.toFixed(2));
    if(!(ratio>=4.5)) process.exitCode=1;
  }
}
