// Rebuild the checked-in, static 1200 × 630 cards with Node and sharp.
// Use Helvetica Neue / Times New Roman / Menlo for the portfolio typefaces.
// Run from the repository root, optionally naming only the cards to refresh.
'use strict';
const sharp = require('sharp');
const fs = require('node:fs');
const {join} = require('node:path');
const out = join(__dirname,'..','image','share');
const paper='#fafaf9', ink='#19191d', violet='#5738d8', lilac='#cec5f8', soft='#eae5ff', navy='#35238f';
const n = (count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('');
const path = (d,w=2,c=violet,opacity=1)=>`<path d="${d}" fill="none" stroke="${c}" opacity="${opacity}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x,y,r,fill=violet,color='none',width=0)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${color}" stroke-width="${width}"/>`;
const box = (x,y,w,h,r,fill,color='none',width=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${color}" stroke-width="${width}"/>`;
const transform = (t,body)=>`<g transform="${t}">${body}</g>`;
const tick = (x,y,r=23)=>dot(x,y,r,violet)+path(`M${x-r*.5} ${y}l${r*.32} ${r*.33} ${r*.7} ${-r*.74}`,r*.16,paper);
const grid = (side=9)=>n(side,i=>path(`M${10+i*400/(side-1)} 10v400M10 ${10+i*400/(side-1)}h400`,1.3,soft));
const ramp=i=>[navy,violet,'#7557ed','#967ffd','#b1a3fb',lilac][i%6];
const node = (x,y,r=16,c=violet)=>dot(x,y,r,paper,c,4)+dot(x,y,r*.45,c);
const ribbons = (x1,y1,x2,y2,width=36,color=violet)=>n(width,i=>{
  const s=i-(width-1)/2, mid=(x1+x2)/2;
  return path(`M${x1} ${y1+s*1.7}C${mid} ${y1+s*4} ${mid} ${y2-s*4} ${x2} ${y2-s*1.7}`,1.2,color);
});
const petals=(count=54)=>n(count,i=>transform('rotate('+(180*i/count)+' 210 210)',
  `<ellipse cx="210" cy="210" rx="197" ry="${62+17*Math.sin(i*Math.PI*6/count)}" stroke="${violet}" stroke-width="1.2" fill="none"/>`));
const stack=(layers)=>n(layers,i=>{
  const y=290-i*170/(layers-1);
  return path(`M10 ${y}l200 -100 200 100 -200 100Z`,2.4,ramp(Math.min(5,Math.floor((layers-1-i)*6/layers))));
});
const dots=(side,fill)=>n(side*side,i=>fill(20+i%side*380/(side-1),20+Math.floor(i/side)*380/(side-1),i));
const timeline = (diff=false)=>grid()+n(10,i=>{
  const y=19+40*i, x=12+[0,30,40,76,87,141,174,184,226,265][i];
  const len=[118,62,139,132,163,115,48,122,140,130][i];
  if(diff)return box(x,y-3,len,12,6,lilac)+box(x,y+11,len*(i===5?.52:.87),12,6,i===5?navy:violet);
  return box(x,y,len,22,11,ramp(i%4))+dot(x+11,y+11,5,paper);
});
const checklist=(review=false)=>n(4,i=>{
  const y=57+i*102, length=[329,276,308,243][i];
  const mark=review && i===1 ? dot(35,y,26,paper,navy,4)+path(`M24 ${y-11}l22 22m-22 0l22 -22`,4,navy) :
    !review && i===3 ? dot(35,y,26,paper,lilac,4) : tick(35,y,28);
  return mark + n(5,j=>path(`M88 ${y-12+j*6}h${length-j*j*2}`,3.2,
    i===3 && !review ? lilac : i===1 && review ? navy : ramp(j)));
});
const arms=()=>n(3,i=>ribbons(12,65+145*i,405,210,40,ramp(3-i)));
const curves=(offset)=>n(26,i=>path(`M5 ${330+offset-i*1.8}C171 ${330+offset-i*5} 165 ${100+offset+i*6} 412 ${90+offset+i*1.7}`,1.3));
const pulse = (x,y)=>n(22,i=>dot(x,y,21+4*i,'none',violet,1.6))+dot(x,y,13);
const steps = (splits)=>n(splits,i=>{
  const scale=390/splits, x=15+i*scale, y=360-i*280/(splits-1);
  return path(`M${x} 395V${y}h${scale}`,3,i===splits-1?navy:lilac)+box(x,y-8,scale,16,8,violet)+dot(x,y,11,paper,violet,5);
});
const wave=(phase=0)=>n(54,i=>{
  const h=15+Math.pow(Math.sin(i*.22+phase),2)*Math.exp(-((i-27)**2)/600)*290*(1+.24*Math.sin(i*.8));
  return box(7.5*i+10,210-h/2,5.4,h,2.7,ramp(Math.floor(i/10)%4));
});
const cards = {
  'trace-classifier':['Trace','Classifier',()=>grid()+n(3,k=>n(86,i=>{
    const angle=i*2.39996+k, r=Math.sqrt(i/85);
    const dx=r*99*Math.cos(angle), dy=r*71*Math.sin(angle)-dx*.48;
    return dot([111,298,261][k]+dx,[177,96,310][k]+dy,5,ramp([0,2,4][k]));
  })) + dot(210,203,51,'none',ink,2.5)+dot(210,203,12,ink,paper,4)],
  'event-inspector':['Event','Inspector',()=>n(23,i=>n(23,j=>{
    const d=Math.abs(i-11-5.5*Math.cos(.3*j+.28)-1.5*Math.sin(.75*j));
    const level=Math.min(5,Math.floor(d/(1.1+.75*Math.sin(j*.65)**2)));
    return box(5+18*j,5+18*i,14,14,3,level===5?soft:ramp(level));
  }))],
  'signal-studio':['Signal','Studio',()=>n(48,i=>{
    const angle=i/47*Math.PI;
    const points=n(241,j=>{
      const t=j/120*Math.PI, r=146+59*Math.cos(3*t+angle);
      const x=210+r*Math.sin(t), y=210+r*Math.cos(t);
      return (j?'L':'M')+x.toFixed(2)+' '+y.toFixed(2);
    });
    return path(points+'Z',1.1,ramp(Math.floor(i/12)),.92);
  })],
  'target-feed-validator':['Target Feed','Validator',()=>
    n(12,i=>n(6,j=>box(9+j*67,38+i*30,26+(i*17+j*11)%33,13,5,ramp((i+2*j)%6))))+
    dot(307,303,93,paper)+tick(307,303,78)],

  incident:['Technical Support','Lab',()=>dots(10,(x,y,i)=>i<83?dot(x,y,14,ramp(Math.floor(i/20)%3)):dot(x,y,12,paper,violet,3.5))],
  har:['Network Request','Analyzer',()=>timeline()],
  'har-diff':['HAR Diff','Analyzer',()=>timeline(true)],
  assistant:['AI Support','Assistant',()=>n(25,i=>transform('translate(0 '+(i*3)+')',path('M77 43H345Q405 43 405 103V193Q405 253 345 253H180L82 329V253Q15 253 15 193V105Q15 43 77 43Z',1.5,ramp(Math.floor(i/6)))))+
    n(3,i=>dot(128+82*i,182,19,ramp(i+1)))],
  analyzer:['AI Log','Analyzer',()=>grid()+n(32,i=>path(`M10 ${346-i*3}Q62 ${352-i*2} 100 ${262-i*4}T197 ${210-i*2}T282 ${237-i*4}T410 ${72-i*1.6}`,1.45))+node(283,174,20,navy)],
  'case-study':['Interactive','Case Study',()=>ribbons(8,88,411,308,63)+ribbons(8,320,411,114,26,navy)+node(24,88)+node(395,308)+node(24,320)+node(395,114)],
  challenges:['Debugging','Challenge',()=>petals()+n(5,i=>dot(210+198*Math.sin(i*2*Math.PI/5),210-198*Math.cos(i*2*Math.PI/5),13,navy,paper,5))],
  evaluator:['AI Answer','Evaluator',()=>checklist(true)],
  health:['Measurement','Health',()=>grid()+n(30,i=>path(`M0 ${218+i}h78l47 ${-79+i*1.8}L190 ${361+i*1.4}L248 ${18+i*1.8}L309 ${217+i}H420`,1.4,ramp(Math.floor(i/8))))],
  glossary:['Analytics','Glossary',()=>n(2,i=>transform(i?'translate(420 0) scale(-1 1)':'translate(0 0)',
    n(12,j=>path('M210 368Q124 316 '+(12+j*7)+' 326V'+(65-j*4)+'Q155 50 210 114Z',2,ramp(Math.floor(j/3))))+
    n(5,j=>path('M109 '+(111+j*40)+'q44 4 78 29',5,navy))))],
  reference:['Solution Design','Reference',()=>stack(18)+n(3,i=>path(`M${60+i*50} ${95-i*25}l200 100`,3))+n(3,i=>path(`M${60+i*50} ${145+i*25}l200 -100`,3))],
  troubleshoot:['Troubleshooting','Decision Tree',()=>n(2,i=>ribbons(30,210,206,112+196*i,21))+n(4,i=>ribbons(203,112+196*Math.floor(i/2),392,63+98*i,13,ramp(i)))+
    node(30,210,24)+node(206,112,20)+node(206,308,20)+n(4,i=>node(392,63+98*i,16,ramp(i)))],
  qa:['Implementation','QA Checklist',()=>checklist()],
  flow:['Data Flow','Visualizer',()=>n(3,i=>ribbons(18+i*128,285-i%2*150,146+i*128,135+i%2*150,29))+
    n(4,i=>node(18+i*128,285-i%2*150,19,navy))],
  evar:['Analytics','Simulator',()=>grid()+steps(5)],
  classification:['Classification','Simulator',()=>dots(9,(x,y,i)=>i%9<3?dot(x,y,15,violet):i%9<6?box(x-14,y-14,28,28,5,ramp(3)):dot(x,y,13,paper,navy,3))],
  attribution:['Attribution','Playground',()=>n(3,i=>ribbons(25,50+160*i,381,210,[17,31,52][i],ramp(3-i)))+
    n(3,i=>node(25,50+160*i,[16,21,27][i]))+tick(381,210,36)],
  profile:['AEP Profile','Simulator',()=>arms()+dot(325,210,89,paper,violet,4)+dot(325,180,29)+path('M272 257Q325 183 378 257',12)],
  identity:['Identity','Playground',()=>n(3,i=>transform('rotate('+(120*i)+' 210 210)',n(16,j=>dot(210,114,73+j*2.5,'none',ramp(i),1.4))+node(210,96,16)))+node(210,210,24,navy)],
  'data-view':['CJA Data View','Simulator',()=>grid()+n(8,i=>{
    const y=244+54*Math.sin(i*.9), h=99+52*Math.sin(i*1.3), x=16+i*50;
    return box(x,y,38,410-y,5,violet)+box(x,y-h-7,38,h,5,ramp(4))+box(x,y-h-42,38,28,5,navy);
  })],
  tags:['Adobe Tags','Simulator',()=>n(3,i=>{
    const y=76+i*134, active=i!==1;
    return box(28,y-52,364,104,52,active?soft:paper,active?violet:lilac,3)+
      n(11,j=>dot(active?340:80,y,9+3.1*j,'none',active?violet:ramp(4),1.9))+
      path(`M${active?72:148} ${y}h197`,3,active?violet:lilac);
  })],
  migration:['Web SDK','Migration Lab',()=>n(3,i=>ribbons(5,70+140*i,392,70+140*i,28,ramp(i)))+
    n(3,i=>path(`M360 ${31+140*i}l40 39 -40 39`,6,ramp(i)))],
  reconcile:['Data','Reconciliation',()=>n(8,i=>ribbons(34,35+i*50,386,35+((i*3)%8)*50,10,ramp(i%4)))+
    n(8,i=>node(34,35+i*50,13)+node(386,35+i*50,13))],
  segments:['Segment','Visualizer',()=>n(3,i=>n(12,j=>dot(210,221+i*50,195-i*60-j*2.6,'none',ramp(i),1.55)))+dot(210,321,12,navy)],
  compare:['Analytics','vs CJA',()=>grid()+curves(-52)+curves(95)],
  xdm:['XDM','Mapper',()=>n(6,i=>ribbons(20,62+i*59,400,62+(5-i)*59,18,ramp(i)))+n(6,i=>box(3,45+i*59,34,34,5,ramp(i))+box(383,45+i*59,34,34,5,ramp(5-i)))],
  'web-sdk':['Web SDK','Lab',()=>pulse(120,208)+pulse(300,208)+node(210,208,13,navy)],
  media:['Media Analytics','Lab',()=>wave(.5)],
  shop:['Sample','Shop',()=>n(20,i=>box(46+i*3,142+i,328-i*6,250-i*4,22,'none',ramp(Math.floor(i/5)),1.6))+
    n(9,i=>path(`M${138+3*i} 175v-72a${72-i*3} ${72-i*3} 0 1 1 ${144-6*i} 0v72`,1.8))],
  traffic:['Portfolio','Clicks',()=>n(5,i=>box(8,34+i*74,[403,298,230,194,93][i],50,9,ramp(i)))],
  start:['Start','Here',()=>n(29,i=>path(`M${i*8} ${65+i*2}l${152-i*2} ${145-i*2} -${152-i*2} ${145-i*2}`,2,ramp(Math.floor(i/6))))],
  cases:['Engineering','Case Studies',()=>n(4,i=>transform('translate('+(i%2*210)+' '+(Math.floor(i/2)*210)+') scale(.44)',i===0?grid()+steps(4):i===1?wave():i===2?petals(32):stack(12)))],
  architecture:['How This','Site Works',()=>stack(22)],
  changelog:['Change','Log',()=>path('M106 22V400',4,lilac)+n(5,i=>node(106,43+i*84,17,ramp(i))+path(`M152 ${43+i*84}h${[202,154,227,125,163][i]}`,12,ramp(i)))],
  insights:['Engineering','Insights',()=>n(32,i=>transform('rotate('+(i*4-64)+' 210 210)',box(72,72,276,276,10,'none',ramp(Math.floor(i/8)),1.8)))]
};

const mark = fs.readFileSync(join(__dirname,'..','image','mark.svg'),'utf8').match(/ d="([^"]+)"/)[1];
const svg=(body,w=1200,h=630)=>Buffer.from(`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
const sans='Helvetica Neue, Helvetica, Arial, sans-serif';
const serif='Times New Roman, Times, serif';
function line(text,y,size,accent) {
  return `<text x="67" y="${y}" font-family="${accent?serif:sans}" font-size="${size}" letter-spacing="${-size*(accent?.05:.061)}" fill="${accent?violet:ink}" font-style="${accent?'italic':'normal'}">${text}</text>`;
}
async function fitted(text,y,maxSize,accent){
  const measure=svg(line(text,112,maxSize,accent),1100,155);
  const {info}=await sharp(measure).trim({threshold:1}).png().toBuffer({resolveWithObject:true});
  const width=Math.max(1,info.width);
  return line(text,y,Math.floor(maxSize*Math.min(1,565/width)),accent);
}
async function render(key) {
  const [first,last,draw]=cards[key];
  const content=box(0,0,1200,630,0,paper)+
    `<path transform="translate(70 63) scale(1.2)" d="${mark}" fill="${ink}"/>
    <text x="124" y="96" font-size="28" font-weight="600" letter-spacing="-1.35" font-family="${sans}" fill="${ink}">Takafumi Sakurai</text>
    <text x="71" y="554" font-size="18" font-family="Menlo,monospace" fill="#575861" letter-spacing="1.2">TSAKURAI.COM</text>`+
    await fitted(first,301,87,false)+await fitted(last,394,95,true)+
    transform('translate(686 97) scale(1.04)',draw());
  const info=await sharp(svg(content)).png({palette:true,colours:112,dither:0,effort:4,compressionLevel:9})
    .toFile(join(out,key+'.png'));
  console.log(key,info.width,info.height,info.size);
}
async function build(){
  fs.mkdirSync(out,{recursive:true});
  for (const key of process.argv.length>2 ? process.argv.slice(2) : Object.keys(cards)) {
    if (!Object.hasOwn(cards,key)) throw Error('Unknown card '+key);
    await render(key);
  }
}
build().catch(err=>{console.error(err);process.exitCode=1;});
