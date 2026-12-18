import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {payment} from './server/razorpay.js'
const records=new Map()
const db={doc(path){return {path,get:async()=>({exists:records.has(path),data:()=>records.get(path)}),create:async data=>{assert(!records.has(path));records.set(path,data)}}},
 runTransaction:fn=>fn({get:r=>r.get(),create:(r,x)=>{assert(!records.has(r.path));records.set(r.path,x)},update:(r,x)=>Object.assign(records.get(r.path),x)})}
const user={uid:'buyer',email:'buyer@example.test'}
const key={id:'rzp_test_simulated',secret:'simulated-secret'}
const input={action:'begin',row:{id:'AF-0000ABCD',phone:'0000000000',address:'Demo lane',total:8990},cart:{0:1}}
const proof={razorpay_order_id:'order_abc',razorpay_payment_id:'pay_xyz',razorpay_signature:createHmac('sha256',key.secret).update('order_abc|pay_xyz').digest('hex')}
const verify={action:'verify',proof}
const result={id:'pay_xyz',order_id:'order_abc',currency:'INR',amount:899000,status:'captured',captured:true,amount_refunded:0}
const mock=async (path,k,body)=>path==='orders'?{...body,id:'order_abc'}:result
test('missing credentials and live keys blocked',async()=>{
 assert.equal((await payment(db,user,{action:'availability'},null)).available,false)
 await assert.rejects(payment(db,user,input,null,mock))
 await assert.rejects(payment(db,user,input,{...key,id:'rzp_live_fake'},mock))
})
test('order amount computed in paise',async()=>{
 await assert.rejects(payment(db,user,{...input,cart:{0:2}},key,mock))
 assert.equal((await payment(db,user,input,key,mock)).amount,899000)
})
test('invalid proof, different buyer, mismatched amount, refunds and uncaptured transactions rejected',async()=>{
 await assert.rejects(payment(db,user,{action:'verify',proof:{...proof,razorpay_signature:'0'.repeat(64)}},key,mock))
 await assert.rejects(payment(db,{uid:'other'},verify,key,mock))
 for(const change of [{amount:1},{currency:'USD'},{order_id:'order_xyz'},{status:'authorized'},{captured:false},{amount_refunded:1}]){
  await assert.rejects(payment(db,user,verify,key,async()=>({...result,...change})))
 }
 assert(!records.has('orders/'+input.row.id))
})
test('duplicate callback creates a single order',async()=>{
 for(let i=0;i<2;i++)assert.equal((await payment(db,user,verify,key,mock)).id,input.row.id)
 assert.equal(records.size,2)
 assert.equal(records.get('orders/'+input.row.id).method,'Razorpay test')
})
