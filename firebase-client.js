import {initializeApp} from 'firebase/app'
import {getAuth,connectAuthEmulator,browserSessionPersistence,setPersistence,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,onAuthStateChanged} from 'firebase/auth'
import {getFirestore,connectFirestoreEmulator,doc,getDoc,collection,query,where,onSnapshot} from 'firebase/firestore'
const local=import.meta.env.MODE==='emulator'
const app=initializeApp(local?{apiKey:'demo-key',projectId:'demo-aquaflow',appId:'demo-app'}:JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG))
const auth=getAuth(app),db=getFirestore(app)
if(local){
 connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true})
 connectFirestoreEmulator(db,'127.0.0.1',8080)
}
export const uid=()=>auth.currentUser?.uid
export const logout=()=>signOut(auth)
export async function login(values,create){
 const fn=create?createUserWithEmailAndPassword:signInWithEmailAndPassword
 await fn(auth,values.email,values.password)
}
async function sendWrite(data){
 const headers={'Content-Type':'application/json',Authorization:'Bearer '+await auth.currentUser.getIdToken()}
 if(import.meta.env.VITE_ANDROID_RELEASE==='1'){
  const {CapacitorHttp}=await import('@capacitor/core')
  const response=await CapacitorHttp.post({url:'https://aquaflow-1e8c7.vercel.app/api/write',headers,data,connectTimeout:15000,readTimeout:30000,disableRedirects:true})
  return {ok:response.status>=200&&response.status<300,json:async()=>typeof response.data==='string'?JSON.parse(response.data):response.data}
 }
 return fetch('/api/write',{method:'POST',headers,body:JSON.stringify(data)})
}
export async function save(table,row,cart){
 if(table==='dealers'&&row.status==='Pending')row.id=uid()
 const result=await sendWrite({table,row,cart})
 if(!result.ok)throw Error('Could not save. Check your account and try again.')
}
export async function payment(input){
 const res=await sendWrite(input)
 if(!res.ok)throw Error('Payment unavailable. Check test settings.')
 return res.json()
}
export async function start(reset,receive,error){
 await setPersistence(auth,browserSessionPersistence)
 let stops=[]
 onAuthStateChanged(auth,async user=>{
  stops.forEach(stop=>stop());stops=[]
  reset('')
  if(!user)return
  try{
   const admin=(await getDoc(doc(db,'admins',user.uid))).exists()
   if(user!==auth.currentUser)return
   reset(admin?'Admin':'Customer')
   for(const table of ['orders','tickets','dealers']){
    const all=collection(db,table)
    stops.push(onSnapshot(admin?all:query(all,where('uid','==',user.uid)),snap=>{
     if(user===auth.currentUser)receive(table,snap.docs.map(d=>d.data()).sort((a,b)=>b.time-a.time))
    },error))
   }
  }catch(e){error(e)}
 })
}
