// Tạo icon và màn hình chờ Android từ logo web: node icons.mjs
import {createRequire} from 'module';import fs from 'fs';
const require=createRequire(new URL('../frontend/package.json',import.meta.url));const {chromium}=require('@playwright/test');
const svg=fs.readFileSync(new URL('../frontend/public/mark.svg',import.meta.url),'base64');
const res=new URL('./android/app/src/main/res/',import.meta.url);
const sizes={mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192};
const b=await chromium.launch(),p=await b.newPage();
async function shot(file,size,scale){await p.setViewportSize({width:size,height:size});const s=Math.round(size*scale),o=(size-s)/2;
await p.setContent(`<body style="margin:0"><img src="data:image/svg+xml;base64,${svg}" style="position:absolute;left:${o}px;top:${o}px;width:${s}px;height:${s}px">`);
await p.screenshot({path:new URL(file,res).pathname.slice(1),omitBackground:true});}
for(const [d,n] of Object.entries(sizes)){await shot(`mipmap-${d}/ic_launcher.png`,n,1);await shot(`mipmap-${d}/ic_launcher_round.png`,n,1);await shot(`mipmap-${d}/ic_launcher_foreground.png`,n*9/4,0.56);}
// Màn hình chờ: nền màu trời của web, logo ở giữa. Giữ nguyên kích thước từng file.
for(const d of fs.readdirSync(res).filter(n=>n.startsWith('drawable'))){const f=new URL(`${d}/splash.png`,res);if(!fs.existsSync(f))continue;
const head=fs.readFileSync(f),w=head.readUInt32BE(16),h=head.readUInt32BE(20),s=Math.round(Math.min(w,h)*0.28);
await p.setViewportSize({width:w,height:h});
await p.setContent(`<body style="margin:0;background:#10437F"><img src="data:image/svg+xml;base64,${svg}" style="position:absolute;left:${(w-s)/2}px;top:${(h-s)/2}px;width:${s}px;height:${s}px">`);
await p.screenshot({path:f.pathname.slice(1)});}
await b.close();
