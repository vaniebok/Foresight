// Local straight-edge detector. Coordinates are in image orientation.
function detectOutline(p,w,h){
 const med=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
 function side(vertical,rev){let n=vertical?w:h,m=vertical?h:w, rows=[];
 const rgb=(k,j)=>{let z=rev?n-1-k:k;return (vertical?j*w+z:z*w+j)*4};
 for(let j=Math.round(m*.23);j<m*.77;j+=Math.max(2,Math.round(m/90))){let candidates=[];for(let k=4;k<n*.29;k++){let a=rgb(k-3,j),b=rgb(k+3,j),v=Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2])+2*Math.abs((p[a]-p[a+2])-(p[b]-p[b+2]));if(v>22)candidates.push([k,v]);}rows.push([j,candidates]);}
 let best=null;for(let slope=-.25;slope<=.251;slope+=.0125){let bins=new Float64Array(n);for(let [j,cs] of rows)for(let [k,v] of cs){let b=Math.round(k-slope*(j-m/2));if(b>=0&&b<n)bins[b]+=Math.min(v,180);}for(let k=4;k<n*.29;k++){let score=(bins[k-1]+bins[k]+bins[k+1])*(1-2.6*k/n);if(!best||score>best.score)best={k,slope,score};}}
 if(!best)return null;let hits=[];for(let [j,cs] of rows){let pred=best.k+best.slope*(j-m/2),near=cs.filter(c=>Math.abs(c[0]-pred)<4).sort((a,b)=>b[1]-a[1]);if(near.length)hits.push([j,near[0][0]]);}if(hits.length<rows.length*.65)return null;let mx=hits.reduce((s,a)=>s+a[0],0)/hits.length,my=hits.reduce((s,a)=>s+a[1],0)/hits.length;let slope=hits.reduce((s,a)=>s+(a[0]-mx)*(a[1]-my),0)/hits.reduce((s,a)=>s+(a[0]-mx)**2,0);let intercept=med(hits.map(a=>a[1]-slope*a[0]));return rev?[n-1-intercept,-slope]:[intercept,slope];}
 let l=side(true,false),r=side(true,true),t=side(false,false),b=side(false,true);if(!l||!r||!t||!b)return null;function cross(v,h){let x=(v[0]+v[1]*h[0])/(1-v[1]*h[1]);return [x,h[0]+h[1]*x];}let q=[cross(l,t),cross(r,t),cross(r,b),cross(l,b)];let lengths=q.map((a,i)=>Math.hypot(a[0]-q[(i+1)%4][0],a[1]-q[(i+1)%4][1]));let ar=(lengths[0]+lengths[2])/(lengths[1]+lengths[3]);return Math.min(ar,1/ar)>.58&&Math.min(ar,1/ar)<.85&&q.every(([x,y])=>x>1&&y>1&&x<w-2&&y<h-2)?q:null;
}
if(typeof module!=='undefined')module.exports=detectOutline;
// Find the first sustained printed transition, rather than the strongest artwork edge.
function printedMargins(p,w,h){function edge(vertical,rev){let n=vertical?w:h,m=vertical?h:w, scores=[];for(let k=Math.ceil(n*.018);k<n*.13;k++){let vals=[];for(let j=Math.ceil(m*.12);j<m*.88;j+=4){let z=rev?n-1-k:k,i=(vertical?j*w+z:z*w+j)*4,d=vertical?12:12*w;vals.push(Math.hypot(p[i+d]-p[i-d],p[i+d+1]-p[i-d+1],p[i+d+2]-p[i-d+2]));}vals.sort((a,b)=>a-b);scores.push([k,vals[Math.floor(vals.length*.3)]]);}let peak=Math.max(...scores.map(a=>a[1]));if(peak<18)return null;let hits=scores.filter(a=>a[1]>=Math.max(18,peak*.72));let first=hits[0];let group=hits.filter(a=>a[0]-first[0]<n*.012);let best=group.reduce((a,b)=>a[1]>b[1]?a:b);return 100*best[0]/n;}return [edge(true,false),edge(true,true),edge(false,false),edge(false,true)];}
// Pokémon-specific outer candidate: connected blue pixels, followed by robust side fits.
function blueOutline(p,w,h,silver=false){
 let mask=new Uint8Array(w*h),seen=new Uint8Array(w*h),best=[];for(let i=0;i<mask.length;i++){let j=i*4;mask[i]=silver?(Math.min(p[j],p[j+1],p[j+2])>105&&Math.max(p[j],p[j+1],p[j+2])-Math.min(p[j],p[j+1],p[j+2])<38?1:0):(p[j+2]-p[j]>12&&p[j+2]>p[j+1]*1.08?1:0);}
 for(let i=0;i<mask.length;i++){if(!mask[i]||seen[i])continue;let q=[i];seen[i]=1;for(let k=0;k<q.length;k++){let a=q[k],x=a%w;for(let b of [x?a-1:-1,x<w-1?a+1:-1,a-w,a+w])if(b>=0&&b<mask.length&&mask[b]&&!seen[b]){seen[b]=1;q.push(b)}}if(q.length>best.length)best=q;}
 if(best.length<w*h*(silver?.025:.08))return null;let xs=best.map(i=>i%w),ys=best.map(i=>Math.floor(i/w)),xmin=w,xmax=0,ymin=h,ymax=0; xmin=w;for(let i=0;i<best.length;i++){xmin=Math.min(xmin,xs[i]);xmax=Math.max(xmax,xs[i]);ymin=Math.min(ymin,ys[i]);ymax=Math.max(ymax,ys[i]);}
 let rows=Array.from({length:h},()=>[w,-1]),cols=Array.from({length:w},()=>[h,-1]);for(let i=0;i<best.length;i++){let x=xs[i],y=ys[i];rows[y][0]=Math.min(rows[y][0],x);rows[y][1]=Math.max(rows[y][1],x);cols[x][0]=Math.min(cols[x][0],y);cols[x][1]=Math.max(cols[x][1],y)}
 function fit(a,lo,hi,k){let pts=[];for(let i=Math.ceil(lo+(hi-lo)*.15);i<hi-(hi-lo)*.15;i++)if(a[i][1]>=0)pts.push([i,a[i][k]]);if(pts.length<(hi-lo)*.5)return null;let med=v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)];let slopes=[];for(let i=0;i<pts.length;i+=5)for(let j=i+20;j<pts.length;j+=7)slopes.push((pts[j][1]-pts[i][1])/(pts[j][0]-pts[i][0]));if(!slopes.length)return null;let s=med(slopes),b=med(pts.map(([x,y])=>y-s*x));if(pts.filter(([x,y])=>Math.abs(y-b-s*x)<3).length<pts.length*.7)return null;return [b,s]}
 let l=fit(rows,ymin,ymax,0),r=fit(rows,ymin,ymax,1),t=fit(cols,xmin,xmax,0),b=fit(cols,xmin,xmax,1);if(!l||!r||!t||!b)return null;let cross=(v,h)=>{let x=(v[0]+v[1]*h[0])/(1-v[1]*h[1]);return [x,h[0]+h[1]*x]};let q=[cross(l,t),cross(r,t),cross(r,b),cross(l,b)];let ar=(xmax-xmin)/(ymax-ymin);return Math.min(ar,1/ar)>.58&&Math.min(ar,1/ar)<.85&&q.every(([x,y])=>x>2&&y>2&&x<w-3&&y<h-3)?q:null;
}
function robustMargins(p,w,h){function edge(vertical,rev){let n=vertical?w:h,m=vertical?h:w, scores=[];for(let k=Math.ceil(n*.018);k<n*.085;k++){let vals=[];for(let j=Math.ceil(m*.15);j<m*.85;j+=Math.max(1,Math.floor(m/140))){let z=rev?n-1-k:k,i=(vertical?j*w+z:z*w+j)*4,d=vertical?4:4*w;let a=0;for(let c=0;c<3;c++){let before=0,after=0;for(let s=1;s<=4;s++){before+=p[i-s*d+c];after+=p[i+s*d+c]}a+=(before-after)**2/16}vals.push(Math.sqrt(a));}vals.sort((a,b)=>a-b);scores.push([k,vals[Math.floor(vals.length*.35)]]);}let peak=Math.max(...scores.map(a=>a[1]));if(peak<12)return null;let best=scores.find(a=>a[1]>=peak*.85);let group=scores.filter(a=>Math.abs(a[0]-best[0])<=4);best=group.reduce((a,b)=>a[1]>b[1]?a:b);return 100*best[0]/n;}return [edge(true,false),edge(true,true),edge(false,false),edge(false,true)];}
// Independent directional transition voting; never use opposite-side symmetry.
function adaptiveMargins(p,w,h,category,face){
 function edge(vertical,rev){const n=vertical?w:h,m=vertical?h:w,step=Math.max(1,Math.floor(m/120)),rows=[];
 const rgb=(k,j,c)=>p[(vertical?j*w+(rev?n-1-k:k):(rev?n-1-k:k)*w+j)*4+c];
 for(let j=Math.round(m*.16);j<m*.84;j+=step){let a=[];for(let k=Math.ceil(n*.014);k<n*.105;k++){let dif=0;for(let c=0;c<3;c++){let x=0,y=0;for(let s=2;s<=5;s++){x+=rgb(k-s,j,c);y+=rgb(k+s,j,c)}dif+=(x-y)**2/16}a[k]=Math.sqrt(dif)}rows.push(a)}
 let scores=[];for(let k=Math.ceil(n*.018);k<n*.10;k++){let hits=0,sum=0;for(let a of rows){let v=a[k];if(v>=15&&v>=Math.max(a[k-3]||0,a[k+3]||0)*.88){hits++;sum+=Math.min(v,95)}}scores.push({k,s:sum/rows.length,h:hits/rows.length})}
 const peaks=scores.filter((a,i)=>a.h>=.40&&a.s>=11&&a.s>=(scores[i-2]?.s||0)&&a.s>=(scores[i+2]?.s||0)).sort((a,b)=>b.s-a.s);if(!peaks.length)return null;
 let best=peaks[0];const near=peaks.filter(a=>a.s>=best.s*.83).sort((a,b)=>a.k-b.k);best=near[0];if(peaks.some(a=>Math.abs(a.k-best.k)>n*.025&&a.s>best.s*.95))return null;return 100*best.k/(n-1);
 }return [edge(true,false),edge(true,true),edge(false,false),edge(false,true)];
}
// Dark frame fallback: measure the first sustained dark-to-art transition independently.
function darkFrameMargins(p,w,h){
 const lum=(x,y)=>{let i=(y*w+x)*4;return .2126*p[i]+.7152*p[i+1]+.0722*p[i+2]};
 function edge(vertical,rev){let n=vertical?w:h,m=vertical?h:w, rows=[];let at=(k,j)=>lum(vertical?(rev?n-1-k:k):j,vertical?j:(rev?n-1-k:k));
 for(let j=Math.round(m*.20);j<m*.80;j+=Math.max(1,Math.floor(m/100))){let base=0;for(let k=Math.ceil(n*.009);k<=Math.ceil(n*.017);k++)base+=at(k,j);base/=Math.ceil(n*.017)-Math.ceil(n*.009)+1;if(base>95)continue;let hit=null;for(let k=Math.ceil(n*.019);k<n*.15;k++){let a=0,b=0;for(let s=2;s<=6;s++){a+=at(k-s,j);b+=at(k+s,j)}if(b/5-a/5>22&&b/5>base+25){hit=k;break}}if(hit!==null)rows.push(hit)}
 let best=null;for(let k=Math.ceil(n*.019);k<n*.15;k++){let hits=rows.filter(x=>Math.abs(x-k)<=Math.max(3,n*.005));if(!best||hits.length>best.hits.length)best={k,hits}}if(!best||best.hits.length<.28*Math.ceil(m*.60/Math.max(1,Math.floor(m/100))))return null;best.hits.sort((a,b)=>a-b);return 100*best.hits[Math.floor(best.hits.length/2)]/(n-1);
 }return [edge(true,false),edge(true,true),edge(false,false),edge(false,true)];
}
