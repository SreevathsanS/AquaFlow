import {createHmac,timingSafeEqual} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {quote} from '../catalog.js'

function requireValid(ok){if(!ok)throw Error('Invalid payment')}
export function keys(){
 let id=process.env.RAZORPAY_KEY_ID,secret=process.env.RAZORPAY_KEY_SECRET
 if(!id&&!secret&&process.env.LOCALAPPDATA){
  try{({id,secret}=JSON.parse(readFileSync(join(process.env.LOCALAPPDATA,'AquaFlow','Credentials','razorpay-test.json'),'utf8').replace(/^\uFEFF/,'')))}catch{return null}
 }
 return /^rzp_test_[A-Za-z0-9]+$/.test(id)&&typeof secret==='string'&&secret.length>=12?{id,secret}:null
}
async function request(path,credentials,body){
 const res=await fetch('https://api.razorpay.com/v1/'+path,{
  method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{Authorization:'Basic '+Buffer.from(credentials.id+':'+credentials.secret).toString('base64'),'Content-Type':'application/json'},
  body:body?JSON.stringify(body):undefined
 })
 requireValid(res.ok)
 return res.json()
}
export async function payment(db,user,input,credentials=keys(),gateway=request){
 const {uid,email}=user,{action,row,cart,proof}=input
 if(action==='availability')return {available:!!credentials}
 requireValid(credentials&&/^rzp_test_[A-Za-z0-9]+$/.test(credentials.id))
 if(action==='begin'){
  requireValid(/^AF-[0-9A-F]{8}$/.test(row.id)&&typeof row.address==='string'&&row.address.trim().length>=6&&row.address.length<=500&&/^\d{10}$/.test(row.phone))
  requireValid(Object.keys(cart).every(k=>/^(0|[1-9]\d?)$/.test(k)))
  const [dealer,admin,existing]=await Promise.all(['dealers/'+uid,'admins/'+uid,'orders/'+row.id].map(path=>db.doc(path).get()))
  requireValid(!admin.exists&&!existing.exists&&(!dealer.exists||dealer.data().status==='Approved'))
  const priced=quote(cart,dealer.exists)
  requireValid(priced.total===row.total)
  const amount=priced.total*100
  const order=await gateway('orders',credentials,{amount,currency:'INR',receipt:row.id})
  requireValid(/^order_[a-zA-Z0-9]+$/.test(order.id)&&order.amount===amount&&order.currency==='INR')
  const record={uid,email,id:row.id,address:row.address,phone:row.phone,pin:String(row.pin||'').slice(0,50),owner:dealer.exists?'Dealer':'Customer',...priced}
  await db.doc('paymentIntents/'+order.id).create({record,created:Date.now(),gatewayOrder:order.id})
  return {key:credentials.id,order_id:order.id,amount,currency:'INR'}
 }
 requireValid(action==='verify'&&/^order_[a-zA-Z0-9]+$/.test(proof.razorpay_order_id)&&/^pay_[a-zA-Z0-9]+$/.test(proof.razorpay_payment_id)&&/^[0-9a-f]{64}$/.test(proof.razorpay_signature))
 const intentRef=db.doc('paymentIntents/'+proof.razorpay_order_id)
 const intent=(await intentRef.get()).data()
 requireValid(intent?.record.uid===uid&&intent.gatewayOrder===proof.razorpay_order_id)
 const pid=proof.razorpay_payment_id
 const expected=createHmac('sha256',credentials.secret).update(intent.gatewayOrder+'|'+pid).digest()
 requireValid(timingSafeEqual(expected,Buffer.from(proof.razorpay_signature,'hex')))
 const result=await gateway('payments/'+pid,credentials)
 requireValid(result.id===pid&&result.order_id===intent.gatewayOrder&&result.amount===intent.record.total*100&&result.currency==='INR'&&result.status==='captured'&&result.captured===true&&!result.amount_refunded)
 await db.runTransaction(async tx=>{
  const current=(await tx.get(intentRef)).data()
  if(current.paymentId){requireValid(current.paymentId===pid);return}
  tx.create(db.doc('orders/'+intent.record.id),{...intent.record,time:Date.now(),status:'Placed',method:'Razorpay test',paymentId:pid,gatewayOrder:intent.gatewayOrder})
  tx.update(intentRef,{paymentId:pid})
 })
 return {id:intent.record.id}
}
