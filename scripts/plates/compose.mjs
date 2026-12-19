import {createRequire} from 'node:module'; import fs from 'node:fs'; const R=process.cwd().replace(/\\/g,'/'); const s=createRequire(R+'/package.json')('sharp'); const A=R+'/.art/work'
const W=2160,H=4320,C=JSON.parse(fs.readFileSync(A+'/crops.json'))
for(const v of['front','back']){
 const base=await s(`${A}/${v}-base.png`).ensureAlpha().raw().toBuffer(); const B=new Float32Array(W*H);for(let i=0;i<W*H;i++)B[i]=(base[i*4]*.3+base[i*4+1]*.59+base[i*4+2]*.11)*base[i*4+3]/255
 const S=new Float32Array(W*H),Q=new Float32Array(W*H)
 for(const [n,c] of Object.entries(C)){const f=`${R}/.art/out/${n}.png`;if(c.view!==v||!fs.existsSync(f))continue
  const {width:w,height:h,left:l,top:t}=c; const p=await s(f).resize(w,h,{fit:'fill',kernel:'lanczos3'}).greyscale().raw().toBuffer({resolveWithObject:true}); const ch=p.info.channels,d=p.data
  // find the small shift that best matches the template (low-res edge correlation)
  let best=[-1,0,0]; const corr=(dx,dy)=>{let a=0,b=0,ab=0,aa=0,bb=0,n=0;for(let y=40;y<h-40;y+=7)for(let x=40;x<w-40;x+=7){const g=B[(y+t)*W+x+l];if(base[((y+t)*W+x+l)*4+3]<128&&0)continue;const q=d[((y+dy)*w+x+dx)*ch];a+=g;b+=q;ab+=g*q;aa+=g*g;bb+=q*q;n++}return (ab-a*b/n)/Math.sqrt((aa-a*a/n)*(bb-b*b/n))}
  for(let dy=-24;dy<=24;dy+=4)for(let dx=-24;dx<=24;dx+=4){const k=corr(dx,dy);if(k>best[0])best=[k,dx,dy]}
  const z=corr(0,0); console.log(n,'corr0',z.toFixed(3),'best',best[0].toFixed(3),best[1],best[2])
  const [,dx,dy]=best,F=150
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const sx=x+dx,sy=y+dy;if(sx<0||sy<0||sx>=w||sy>=h)continue
   const e=Math.min(t+y<40?1e9:y, x, w-1-x, t+h>=H-5?1e9:h-1-y)/F, k=Math.min(1,e); const g=Math.max(1e-4,k*k*(3-2*k))**3*(1+Math.min(3,Math.min(x,w-x,y,h-y)/F)); const o=(y+t)*W+x+l;S[o]+=g*d[(sy*w+sx)*ch];Q[o]+=g}}
 const o=Buffer.alloc(W*H),m=Buffer.alloc(W*H);for(let i=0;i<W*H;i++){const k=Math.min(1,Q[i]*8);o[i]=Q[i]>1e-9?S[i]/Q[i]*k+B[i]*(1-k):B[i];m[i]=k*255}
 await s(o,{raw:{width:W,height:H,channels:1}}).png().toFile(`${A}/${v}-comp.png`)
 await s(m,{raw:{width:W,height:H,channels:1}}).png().toFile(`${A}/${v}-cover.png`)
}
const c=[];let x=0;for(const v of['front','back']){c.push({input:await s(`${A}/${v}-comp.png`).resize({height:1500}).toColourspace('srgb').png().toBuffer(),left:x,top:0});x+=760}
await s({create:{width:x,height:1500,channels:3,background:'#000'}}).composite(c).png().toFile(A+'/comp-check.png')
