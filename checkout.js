let loading
function load(){
 if(window.Razorpay)return Promise.resolve()
 if(!loading)loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://checkout.razorpay.com/v1/checkout.js'
  script.onload=resolve
  script.onerror=()=>{loading=null;reject(Error('Unable to load Razorpay'))}
  document.head.append(script)
 })
 return loading
}
export async function checkout(fb,row,cart){
 const slot='testPayment:'+fb.uid()
 let proof=JSON.parse(sessionStorage.getItem(slot)||'null')
 if(!proof){
  await load()
  const options=await fb.payment({action:'begin',row,cart})
  proof=await new Promise((resolve,reject)=>{
   const widget=new window.Razorpay({...options,name:'AquaFlow',description:'Test order '+row.id,
    handler:resolve,modal:{ondismiss:()=>reject(Error('Checkout closed. Your bag is saved.'))}})
   widget.open()
  })
  sessionStorage.setItem(slot,JSON.stringify(proof))
 }
 try{
  const result=await fb.payment({action:'verify',proof})
  sessionStorage.removeItem(slot)
  return result.id
 }catch{throw Error('Payment unverified. Retry verification before paying again.')}
}
