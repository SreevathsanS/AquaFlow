import {products} from './catalog.js'
import fs from 'node:fs'
import {chromium} from 'playwright-core'
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
const p=products[Math.floor(Date.parse(day)/86400000)%products.length]
const intros=['Make space for fresh water at home.','Put a refill within easy reach.','Keep water moving where you need it.','Planning your next filter change?','Give your sink a simple upgrade.']
let caption=intros[Math.min(4,p.i===15?4:p.i>>2)]+' Meet the AquaFlow '+p.name+' for ₹'+p.price.toLocaleString('en-IN')+'.\n\n#AquaFlow #WaterCare #'+p.category
const env=process.env
const live=process.argv.includes('--publish')
const dir='posts/'+day
fs.mkdirSync(dir,{recursive:true})
if(live&&fs.existsSync(dir+'/published.json'))process.exit(0)
async function post(url,body,headers={}){
 const response=await fetch(url,{method:'POST',headers,body})
 if(!response.ok)throw Error('Provider request failed with HTTP '+response.status)
 return response.json()
}
if(env.CAPTION_URL){
 const result=await post(env.CAPTION_URL,JSON.stringify({model:env.CAPTION_MODEL,messages:[{role:'user',content:'Write one short Instagram caption with 4 hashtags for AquaFlow '+p.name+', INR '+p.price+'. No invented specs, offers or health claims. Return just the copy.'}]}),{'Content-Type':'application/json',Authorization:'Bearer '+env.CAPTION_KEY})
 caption=result.choices[0].message.content
}
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1080,height:1080}})
 await page.setContent(`<style>body{margin:0;background:linear-gradient(135deg,#fff,#d5eeff);font: bold 55px Arial;color:#103661;text-align:center;padding-top:60px}div{margin:34px auto;width:700px;height:700px;background:url(data:image/png;base64,${fs.readFileSync('public/products.png').toString('base64')}) ${p.i%4*100/3}% ${Math.floor(p.i/4)*100/3}%/400% 400%;mix-blend-mode:multiply}</style>AquaFlow<div></div>${p.name}`)
 await page.screenshot({path:dir+'/product.jpg',quality:95})
}finally{await browser.close()}
fs.writeFileSync(dir+'/caption.txt',caption)
console.log(dir,caption)
if(live){
 for(const k of ['CAPTION_URL','CLOUD_NAME','UPLOAD_PRESET','GRAPH_BASE','IG_ID','IG_TOKEN'])if(!env[k])throw Error('Missing '+k)
 const form=new FormData()
 form.append('file',new Blob([fs.readFileSync(dir+'/product.jpg')]),'product.jpg')
 form.append('upload_preset',env.UPLOAD_PRESET)
 const image=await post('https://api.cloudinary.com/v1_1/'+env.CLOUD_NAME+'/image/upload',form)
 const graph=(path,fields)=>post(env.GRAPH_BASE+'/'+env.IG_ID+'/'+path,new URLSearchParams({...fields,access_token:env.IG_TOKEN}))
 const container=await graph('media',{image_url:image.secure_url,caption})
 const result=await graph('media_publish',{creation_id:container.id})
 fs.writeFileSync(dir+'/published.json',JSON.stringify(result))
}

