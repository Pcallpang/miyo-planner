export function surface(w:number,h:number){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c.getContext('2d')!
}
export function glow(c:CanvasRenderingContext2D,x:number,y:number,r:number,col:string){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#ffffff');g.addColorStop(.09,col);g.addColorStop(1,col+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
export function scenery(kart:boolean){
 const c=surface(2048,768)
 let seed=133
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const g=c.createLinearGradient(0,0,0,520)
 g.addColorStop(0,'#060c29');g.addColorStop(.48,kart?'#452481':'#20388c');g.addColorStop(1,kart?'#fa51a3':'#617ee7')
 c.fillStyle=g;c.fillRect(0,0,2048,768)
 for(let i=0;i<520;i++){c.fillStyle='#c3eaff99';c.fillRect(rand()*2048,rand()*350,2,2)}
 if(kart){
  glow(c,1510,201,208,'#ef61ff')
  c.fillStyle='#ffdcc4';c.beginPath();c.arc(1510,201,102,0,7);c.fill()
  for(let i=0;i<9;i++){c.fillStyle='#e063ab';c.fillRect(1407,182+14*i,206,i+1)}
  for(let row=0;row<3;row++)for(let x=0;x<2048;){
   const w=35+rand()*100,y=115+rand()*213+row*60
   const color=rand()<.5?'#20eeff':'#ff47cd'
   c.fillStyle=['#432778','#28205e','#0d1339'][row];c.fillRect(x,y,w,560)
   c.fillStyle=color;c.fillRect(x,y,w,4);c.fillRect(x+w-5,y,3,400)
   if(rand()<.5)c.fillRect(x+w*.45,y-46,3,46)
   for(let j=x+6;j<x+w-10;j+=10)for(let l=y+10;l<550;l+=14){
    c.fillStyle=rand()<.25?color+'aa':'#797ff445';c.fillRect(j,l,6,6)
   }
   x+=w+rand()*15
  }
 }else{
  c.fillStyle='#112149';c.fillRect(0,325,2048,400)
  for(let j=0;j<3;j++){
   const y=296+j*88
   c.fillStyle='#080f2d';c.fillRect(0,y,2048,85)
   for(let i=0;i<3700;i++){
    const x=rand()*2048
    if(x%156<11)continue
    c.fillStyle=['#309ac8','#6559cc','#fc9b5e','#d5f5ff','#d54365','#2c4771'][Math.floor(rand()*6)]
    c.fillRect(x,y+rand()*72,4,6)
   }
   c.fillStyle='#60eaff';c.fillRect(0,y+78,2048,4)
  }
  for(const x of [155,524,1524,1893]){
   c.fillStyle='#122053';c.fillRect(x-12,144,24,166);c.fillRect(x-86,95,172,103)
   c.save();c.globalCompositeOperation='lighter'
   for(let i=-3;i<=3;i++)for(let j=0;j<4;j++){
    glow(c,x+i*23,114+j*22,25,'#5ac8ff');c.fillStyle='white';c.fillRect(x+i*23-8,108+j*22,16,11)
   }
   glow(c,x,149,181,'#5dafff');c.restore()
  }
 }
 c.fillStyle='#0a1633';c.fillRect(0,548,2048,220)
 for(let i=0;i<18;i++){
  c.fillStyle=i%2?'#25efff':'#fc58ad'
  c.font='italic 900 40px Arial';c.fillText('❯❯❯',i*120,599)
 }
 return c.canvas
}
export function lane(kart:boolean){
 const c=surface(1024,256)
 const g=c.createLinearGradient(0,0,0,256)
 ;(kart?['#43366d','#141935','#181831','#51316b']:['#b14042','#db5348','#c73b30','#a83436']).forEach((col,i)=>g.addColorStop(i/3,col))
 c.fillStyle=g;c.fillRect(0,0,1024,256)
 for(let i=0;i<14000;i++){c.fillStyle=i%2?'#ffffff10':'#00000018';c.fillRect(Math.random()*1024,Math.random()*256,kart?9:2,2)}
 for(const y of [0,251]){
  c.fillStyle=kart?'#48eaff':'#ffead8';c.fillRect(0,y,1024,5)
  for(let x=0;x<1024;x+=128){
   c.fillStyle=kart?'#fa4dbd':'#fff3d9';c.fillRect(x,y?234:17,kart?84:5,kart?6:12)
  }
 }
 if(kart)for(let i=0;i<3;i++){
  c.strokeStyle='#97fdff38';c.lineWidth=13;c.beginPath();c.moveTo(380+i*56,70);c.lineTo(422+i*56,128);c.lineTo(380+i*56,186);c.stroke()
 }
 return c.canvas
}
