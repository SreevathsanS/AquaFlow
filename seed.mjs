import {initializeApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {getFirestore} from 'firebase-admin/firestore'
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
const app=initializeApp({projectId:'demo-aquaflow'})
const auth=getAuth(app)
for(const name of ['admin','customer','dealer']){
 const email=name+'@aquaflow.test'
 const user=await auth.getUserByEmail(email).catch(async err=>{
 if(err.code!=='auth/user-not-found')throw err
 return auth.createUser({email,password:'LocalDemo42!'})
 })
 if(name==='admin')await getFirestore(app).doc('admins/'+user.uid).set({enabled:true})
}
console.log('Local accounts ready')
process.exit(0)
