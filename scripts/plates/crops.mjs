import {createRequire} from 'node:module'; import fs from 'node:fs'; const R=process.cwd().replace(/\\/g,'/'); const s=createRequire(R+'/package.json')('sharp'); const A=R+'/.art/work'
const k=4320/1400
// x,y,w,h in 1400-px check coordinates; aspect 1:1, 3:4 or 4:3
const C={
 'front-1-head-neck':['front',215,5,270,270],
 'front-2-chest-shoulders':['front',140,215,420,315*1],
 'front-3-abs-obliques':['front',150,380,375,375],
 'front-4-arm-left':['front',20,330,390,520],
 'front-5-arm-right':['front',300,330,390,520],
 'front-6-thighs':['front',130,650,360,480],
 'front-7-lower-legs':['front',170,1010,390,390],
 'back-1-head-neck':['back',200,5,270,270],
 'back-2-traps-shoulders':['back',130,190,440,330],
 'back-3-lats-lower-back':['back',160,320,360,360],
 'back-4-arm-left':['back',20,330,390,520],
 'back-5-arm-right':['back',300,330,390,520],
 'back-6-glutes-hamstrings':['back',150,570,360,480],
 'back-7-calves':['back',170,1010,390,390]}
const meta={}
for(const [n,[v,x,y,w,h]] of Object.entries(C)){const r={left:Math.round(x*k),top:Math.round(y*k),width:Math.round(w*k),height:Math.round(h*k)};r.height=Math.min(r.height,4320-r.top);r.width=Math.min(r.width,2160-r.left);meta[n]={view:v,...r}
 await s(`${A}/${v}-base.png`).flatten({background:'#000'}).extract(r).png().toFile(`${R}/.art/in/${n}.png`)}
fs.writeFileSync(A+'/crops.json',JSON.stringify(meta)); console.log(meta)
for(const v of['front','back'])await s(`${A}/${v}-base.png`).flatten({background:'#000'}).resize({height:2048}).png().toFile(`${R}/.art/in/${v}-0-whole.png`)
