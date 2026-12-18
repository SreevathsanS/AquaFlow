import {defineConfig} from 'vite'
import fs from 'node:fs'
export default defineConfig(({mode})=>({server:{host:'127.0.0.1',watch:{ignored:['**/sdk/**','**/jdk/**','**/android/**','**/posts/**','**/*.log']}},plugins:[{name:'local-demo',configureServer(server){
 if(mode==='emulator'||mode==='live'){
 if(mode==='emulator'){
 process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
 process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
 }else if(process.env.FIRESTORE_EMULATOR_HOST||process.env.FIREBASE_AUTH_EMULATOR_HOST){throw Error('Remove emulator variables for live mode')}
 server.middlewares.use('/api/write',async(req,res)=>{
 try{
 let body=''
 for await(const chunk of req)body+=chunk
 req.body=JSON.parse(body)
 const {default:write}=await import('./api/write.js')
 await write(req,res)
 }catch(e){console.error(e.message);res.statusCode=400;res.end()}
 })
 return
 }
 const file='.demo.json'
 const data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{orders:[],dealers:[],tickets:[]}
 server.middlewares.use('/demo',async(req,res)=>{
 res.setHeader('Content-Type','application/json')
 res.setHeader('Cache-Control','no-store')
 try{
 if(req.method==='POST'){
 if(req.headers['content-type']!=='application/json')throw Error()
 let body=''
 for await(const chunk of req)body+=chunk
 const {table,row}=JSON.parse(body)
 if(!Object.hasOwn(data,table))throw Error()
 const old=data[table].find(x=>x.id===row.id)
 if(old)Object.assign(old,row)
 else data[table].unshift(row)
 fs.writeFileSync(file,JSON.stringify(data))
 }
 res.end(JSON.stringify(data))
 }catch{res.statusCode=400;res.end('{}')}
 })
}}]}))

