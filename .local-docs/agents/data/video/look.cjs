// Plain pictures of pages as an account, to check them before a take: node look.cjs <outDir> <email> <light|dark> <shiftHours> <path> [path...]
const path=require('path');const {chromium}=require(path.resolve(__dirname,'../../../../Frontend/node_modules/playwright'));
(async()=>{const [out,email,theme,shift,...paths]=process.argv.slice(2);const b=await chromium.launch();
const c=await b.newContext({viewport:{width:1536,height:864},locale:'en-GB',timezoneId:'Africa/Tunis'});
await c.addInitScript(([t,ms])=>{try{localStorage.theme=t}catch{}
 const D=Date;if(ms){class S extends D{constructor(...a){a.length?super(...a):super(D.now()+ms)}static now(){return D.now()+ms}}window.Date=S}
 addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='nextjs-portal{display:none}';document.head.append(s)})},[theme,shift*36e5]);
const p=await c.newPage();await p.goto('http://localhost:3000/');await p.waitForTimeout(4000);
await p.getByLabel('Email').fill(email);await p.getByRole('button',{name:'Continue',exact:true}).click();
await p.locator('input[type=password]').fill(process.env.FUSION_LOCAL_PASSWORD);await p.getByRole('button',{name:/^Sign in/}).click();
await p.waitForURL(u=>!/login|sign-?in/.test(u.pathname)&&u.pathname!=='/',{timeout:60000}).catch(()=>{});
for(const [i,q] of paths.entries()){await p.goto('http://localhost:3000'+q);await p.waitForTimeout(9000);await p.screenshot({path:`${out}/look-${theme}-${i}.png`,fullPage:true});
 console.log(q,p.url());console.log((await p.locator('main').first().innerText()).split('\n').filter(l=>/ago|\bin \d|hour|min|day|Dec|morning|evening|afternoon|yesterday|\d\d:\d\d|expire|until/i.test(l)).join(' | '))}
await b.close()})().catch(e=>{console.error(e.message);process.exit(1)});
