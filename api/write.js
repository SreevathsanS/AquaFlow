import {initializeApp,getApps,cert,applicationDefault} from 'firebase-admin/app'
import {getFirestore} from 'firebase-admin/firestore'
import {getAuth} from 'firebase-admin/auth'
import {payment} from '../server/razorpay.js'
import {quote} from '../catalog.js'
const states={orders:['Confirmed','Shipped','Delivered','Cancelled'],tickets:['Scheduled','Completed'],dealers:['Approved','Rejected']}
function check(ok){if(!ok)throw Error('Invalid request')}
export default async function write(req,res){
 res.setHeader('Content-Type','application/json')
 try{
  check(req.method==='POST'&&req.headers.authorization?.startsWith('Bearer '))
  const emulator=process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST
  const app=getApps()[0]||initializeApp(emulator?{projectId:'demo-aquaflow'}:{projectId:'aquaflow-1e8c7',credential:process.env.FIREBASE_SERVICE_ACCOUNT?cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)):applicationDefault()})
  const {uid,email}=await getAuth(app).verifyIdToken(req.headers.authorization.slice(7))
  const db=getFirestore(app)
  if(req.body.action){res.setHeader('Cache-Control','no-store');return res.end(JSON.stringify(await payment(db,{uid,email},req.body)))}
  const {table,row,cart}=req.body
  check(Object.hasOwn(states,table)&&typeof row.id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(row.id))
  await db.runTransaction(async tx=>{
   const admin=(await tx.get(db.doc('admins/'+uid))).exists
   const dealer=await tx.get(db.doc('dealers/'+uid))
   const ref=db.collection(table).doc(row.id)
   if(admin){
    check(states[table].includes(row.status))
    tx.update(ref,{status:row.status})
    return
   }
   const base={uid,email,id:row.id,time:Date.now(),owner:dealer.exists?'Dealer':'Customer'}
   if(table==='dealers'){
    check(row.id===uid&&!dealer.exists)
    tx.create(ref,{...base,owner:'Dealer',issue:email,status:'Pending'})
    return
   }
   check(!dealer.exists||dealer.data().status==='Approved')
   check(typeof row.address==='string'&&row.address.trim().length>0&&row.address.length<=500&&/^\d{10}$/.test(row.phone))
   const contact={...base,address:row.address,phone:String(row.phone)}
   if(table==='orders'){
    check(Object.keys(cart).every(k=>/^(0|[1-9]\d?)$/.test(k)))
    const priced=quote(cart,dealer.exists)
    check(priced.total===row.total)
    tx.create(ref,{...contact,...priced,pin:String(row.pin||'').slice(0,50),status:'Placed'})
   }else{
    check(['Installation','Repair','Filter change'].includes(row.issue)&&/^\d{4}-\d{2}-\d{2}$/.test(row.date))
    tx.create(ref,{...contact,issue:row.issue,date:row.date,status:'Requested'})
   }
  })
  res.end('{}')
 }catch(e){console.error('Write refused',e.code||e.message);res.statusCode=403;res.end('{"error":"Write refused"}')}
}

