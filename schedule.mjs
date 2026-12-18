import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
function tick(){
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',hourCycle:'h23'}).format(new Date()))
 const live=process.argv.includes('--publish')
 if(hour<9||existsSync('posts/'+day+'/'+(live?'published.json':'caption.txt')))return
 try{execFileSync(process.execPath,['daily.mjs',...(live?['--publish']:[])],{stdio:'inherit'})}catch{console.error('Daily run failed. Check provider settings.');process.exit(1)}
}
tick()
setInterval(tick,60000)
