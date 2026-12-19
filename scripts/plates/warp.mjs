import {createRequire} from 'node:module'; const R=process.cwd().replace(/\\/g,'/'); const s=createRequire(R+'/package.json')('sharp'); const out=R+'/.art/work'
const W=2160,H=4320
const lerp=(P,t)=>{for(let i=1;i<P.length;i++)if(t<=P[i][0]){let u=(t-P[i-1][0])/(P[i][0]-P[i-1][0]);u=u*u*(3-2*u);return P[i-1][1]+(P[i][1]-P[i-1][1])*u}return P.at(-1)[1]}
// width factor by height on the body (0 head top, 1 soles)
const WX=[[0,1],[.115,1],[.2,1.24],[.3,1.18],[.4,1.12],[.5,1.2],[.6,1.22],[.72,1.12],[.8,1.22],[.92,1.12],[1,1.12]]
// source height -> target height: shorter legs, taller torso
const lin=(P,t)=>{for(let i=1;i<P.length;i++)if(t<=P[i][0])return P[i-1][1]+(P[i][1]-P[i-1][1])*(t-P[i-1][0])/(P[i][0]-P[i-1][0]);return P.at(-1)[1]}
const Y=[[0,0],[.125,.13],[.48,.515],[1,1]]
for(const v of['front','back']){
 const {data:c}=await s(`${R}/.art/src/${v}-xl.webp`).ensureAlpha().raw().toBuffer({resolveWithObject:true}); const {data:id}=await s(`${R}/.art/src/${v}-xl-id.png`).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 let t=H,b=0,l=W,r=0; for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2)if(c[(y*W+x)*4+3]>128){t=Math.min(t,y);b=Math.max(b,y);l=Math.min(l,x);r=Math.max(r,x)}
 const h=b-t, cx=(()=>{let a=0,n=0;const y0=t+h*.25|0;for(let y=y0;y<y0+200;y+=4)for(let x=0;x<W;x+=4)if(c[(y*W+x)*4+3]>128){a+=x;n++}return a/n})()
 const oc=Buffer.alloc(W*H*4),oi=Buffer.alloc(W*H*4)
 for(let y=0;y<H;y++){const ty=(y-t)/h; if(ty<-.02||ty>1.02)continue; const sy=ty<0||ty>1?ty:lin(Y.map(a=>[a[1],a[0]]),ty); const yy=t+sy*h, k=lerp(WX,Math.min(1,Math.max(0,sy)))
  const y0=Math.floor(yy),fy=yy-y0; if(y0<0||y0+1>=H)continue
  for(let x=0;x<W;x++){const xx=cx+(x-W/2)/k,x0=Math.floor(xx),fx=xx-x0;if(x0<0||x0+1>=W)continue;const o=(y*W+x)*4
   const p=[(y0*W+x0)*4,(y0*W+x0+1)*4,((y0+1)*W+x0)*4,((y0+1)*W+x0+1)*4],w=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy];let a=0;for(let i=0;i<4;i++)a+=c[p[i]+3]*w[i]
   if(a>0){for(let q=0;q<3;q++){let z=0;for(let i=0;i<4;i++)z+=c[p[i]+q]*c[p[i]+3]*w[i];oc[o+q]=z/a}oc[o+3]=a}
   const n=(Math.round(yy)*W+Math.round(xx))*4;for(let q=0;q<4;q++)oi[o+q]=id[n+q]}}
 const raw={raw:{width:W,height:H,channels:4}}
 await s(oc,raw).png().toFile(`${out}/${v}-base.png`); await s(oi,raw).png().toFile(`${out}/${v}-id.png`)
 console.log(v,{t,b,l,r,cx:Math.round(cx)})
}
const c=[];let x=0;for(const v of['front','back']){c.push({input:await s(`${out}/${v}-base.png`).flatten({background:'#000'}).resize({height:1400}).png().toBuffer(),left:x,top:0});x+=710}
await s({create:{width:x,height:1400,channels:3,background:'#000'}}).composite(c).png().toFile(out+'/base-check.png')
