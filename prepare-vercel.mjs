import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const target='vercel-release'
fs.mkdirSync(target,{recursive:true})
const pkg=JSON.parse(fs.readFileSync('package-lock.json')).packages
const write=(file,value)=>fs.writeFileSync(path.join(target,file),JSON.stringify(value,null,2))
write('package.json',{name:'aquaflow-store',private:true,type:'module',engines:{node:'24.x'},dependencies:{'firebase-admin':'13.10.0'}})
write('vercel.json',{framework:null,outputDirectory:'dist',buildCommand:'node --check api/write.js',rewrites:[{source:'/admin',destination:'/index.html'}],headers:[{source:'/(.*)',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'X-Frame-Options',value:'DENY'}]}]})
for(const file of ['api/write.js','server/razorpay.js','catalog.js','dist/index.html','dist/products.png',...fs.readdirSync('dist/assets').map(n=>'dist/assets/'+n)]){
 fs.mkdirSync(path.dirname(path.join(target,file)),{recursive:true})
 fs.copyFileSync(file,path.join(target,file))
}
for(const f of fs.readdirSync(target,{recursive:true})){
 if(f==='.gitignore'||f.startsWith('.vercel/')||f.startsWith('.vercel\\'))continue
 const p=path.join(target,f)
 if(fs.statSync(p).isDirectory())continue
 assert(/^(?:dist\/(?:index\.html|products\.png|assets\/[\w.-]+\.(?:js|css))|api\/write\.js|server\/razorpay\.js|catalog\.js|package(?:-lock)?\.json|vercel\.json)$/.test(f.replaceAll('\\','/')),f)
 assert(!/BEGIN (?:RSA )?PRIVATE KEY|@aquaflow\.test|LocalDemo42|private_key_id|@aquaflow-1e8c7\.iam\.gserviceaccount\.com/.test(fs.readFileSync(p,'utf8')),f)
}
console.log('Upload allowlist and credential scan passed')




