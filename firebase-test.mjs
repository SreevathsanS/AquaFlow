import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
const open=async role=>{
 const p=await browser.newPage()
 p.on('pageerror',err=>console.log(err.message))
 p.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,180))})
 await p.goto('http://127.0.0.1:5174')
 await p.waitForLoadState('networkidle')
 await p.fill('[name=email]',role+'@aquaflow.test')
 await p.fill('[name=password]','LocalDemo42!')
 await p.click('#auth .primary')
 return p
}
const a=await open('admin'),u=await open('customer')
await u.click('[data-a="add:0"]')
await u.click('[data-a="go:Cart"]')
await u.fill('[name=address]','Test street')
await u.fill('[name=phone]','0000000000')
await u.click('#order button')
const id=await u.locator('dialog[open] p').textContent()
await a.getByText(id).waitFor()
await a.click('[data-a="status:orders:'+id+':Confirmed"]')
await u.click('dialog .close')
await u.locator('.record').filter({hasText:id}).getByText('Confirmed').waitFor()
console.log('Synced',id)
const token=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'dealer@aquaflow.test',password:'LocalDemo42!',returnSecureToken:true})}).then(r=>r.json())
assert(token.idToken)
const headers={Authorization:'Bearer '+token.idToken,'Content-Type':'application/json'}
const base='http://127.0.0.1:8080/v1/projects/demo-aquaflow/databases/(default)/documents/'
assert.equal((await fetch(base+'orders/'+id,{headers})).status,403)
assert.equal((await fetch(base+'admins/'+token.localId,{headers,method:'PATCH',body:'{"fields":{}}'})).status,403)
assert.equal((await fetch('http://127.0.0.1:5174/api/write',{headers,method:'POST',body:JSON.stringify({table:'orders',row:{id:'FORGED',phone:'0000000000',address:'Test street',total:1},cart:{0:1}})})).status,403)
console.log('Cross-user reads, admin self-promotion and altered price blocked')
const d=await open('dealer')
await d.click('[data-a="go:Profile"]')
await a.click('[data-a="go:Dealers"]')
if(await d.locator('[data-a=apply]').count())await d.click('[data-a=apply]')
const approve=a.locator('[data-a="status:dealers:'+token.localId+':Approved"]')
await Promise.race([approve.waitFor(),a.getByText('Approved',{exact:true}).first().waitFor()])
if(await approve.count())await approve.click()
await d.click('[data-a="go:Shop"]')
await d.getByText('₹7,012',{exact:true}).first().waitFor()
console.log('Wholesale price verified')
}finally{await browser.close()}
