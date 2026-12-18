import './style.css'
import {products,categories,quote} from './catalog'
import {createIcons,Droplets,ShoppingBag,House,Package,Wrench,UserRound,Moon,Sun,Plus,Search,ArrowRight,X} from 'lucide'
const $=s=>document.querySelector(s),app=$('#app'),modal=$('dialog')
const icon=n=>'<i data-lucide="'+n+'"></i>'
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=n=>'₹'+n.toLocaleString('en-IN')
const photo=i=>`<div class="photo" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*100/3}%"></div>`
const btn=(action,label,c='')=>`<button class="${c}" data-a="${action}">${label}</button>`
const draw=()=>createIcons({icons:{Droplets,ShoppingBag,House,Package,Wrench,UserRound,Moon,Sun,Plus,Search,ArrowRight,X}})
const cloud=import.meta.env.MODE==='emulator'||!!import.meta.env.VITE_FIREBASE_CONFIG
let paymentReady=false
const pending=()=>cloud&&sessionStorage.getItem('testPayment:'+fb?.uid())
function payControl(){
 if(!cloud)return ''
 return '<button type="submit" value="razorpay" class="primary" '+(paymentReady?'':'disabled')+'>'+(pending()?'Retry payment verification':paymentReady?'Pay with Razorpay · Test mode':'Razorpay test · Keys required')+'</button>'
}
let fb
const prefix=()=>cloud?fb?.uid():role
const adminEntry=location.pathname.replace(/\/$/,'')==='/admin'
const authForm=()=>`<div class="welcome">${photo(1)}<h2>${adminEntry?'AquaFlow Admin':'Welcome to AquaFlow'}</h2><form id="auth"><input type="email" name="email" placeholder="Email" required autocomplete="username"><input name="password" type="password" minlength="6" placeholder="Password" required autocomplete="current-password"><button class="primary">Sign in</button>${adminEntry?'':'<button value="create">Create account</button>'}</form><p>${adminEntry?'Administrator access only.':'Dealers can request access under Profile.'}</p></div>`
let data={orders:[],tickets:[],dealers:[]},role=cloud?'':sessionStorage.role||'',page=role==='Admin'?'Orders':'Shop',cat='All',term='',cart={},timer
const admin=()=>role==='Admin',dealer=()=>role==='Dealer'
const price=p=>dealer()?p.wholesale:p.price
const count=()=>Object.values(cart).reduce((a,b)=>a+b,0)
const toast=s=>{const o=$('output');o.textContent=s;o.hidden=false;clearTimeout(timer);timer=setTimeout(()=>o.hidden=true,3100)}
const show=html=>{modal.innerHTML=btn('close',icon('x'),'close')+html;modal.showModal();draw()}
const navigate=p=>{page=p;modal.close();render();scrollTo(0,0)}
const tabs={Shop:'house',Orders:'package',Service:'wrench',Profile:'user-round',Dealers:'user-round'}
async function sync(table,row){
 if(cloud)return fb.save(table,row,cart)
 const res=await fetch('/demo',table?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({table,row})}:{})
 if(!res.ok)throw Error('Demo server unavailable')
 const next=await res.json()
 if(JSON.stringify(next)!==JSON.stringify(data)){
 const previous=data
 data=next
 if(!table&&role&&!admin()&&previous.orders.some(o=>o.owner===role&&next.orders.find(x=>x.id===o.id)?.status!==o.status))toast('Order status updated')
 if(!modal.open&&page!=='Cart'&&page!=='Profile')render()
 }
}
function cards(){
 const matches=products.filter(p=>(cat==='All'||p.category===cat)&&(p.name+' '+p.category).toLowerCase().includes(term.toLowerCase()))
 return matches.map(p=>`<article><button class="product" data-a="view:${p.id}">${photo(p.i)}<small>${p.category}</small><b>${p.name}</b></button><section><strong>${money(price(p))}</strong>${btn('add:'+p.id,icon('plus'),'round')}</section></article>`).join('')||'<p>No matching products</p>'
}
function shop(){return `<div class="hero"><div><small>${dealer()?'DEALER EXCLUSIVE':'THE COVE COLLECTION'}</small><h1>${dealer()?'Wholesale<br>pricing':'Pure water.<br>Simple living.'}</h1>${btn('view:0','Explore Cove '+icon('arrow-right'))}</div>${photo(0)}</div>
<label>${icon('search')}<input id="search" placeholder="Search purifiers, filters and more" value="${esc(term)}"></label>
<div class="chips">${['All',...categories].map(x=>btn('cat:'+x,x,x===cat?'active':'')).join('')}</div><div class="grid">${cards()}</div>`}
function basket(){
 if(!count())return '<h2>Your bag is empty</h2>'+btn('go:Shop','Browse products','primary')
 return '<h2>Your bag</h2>'+Object.keys(cart).map(id=>{
 const p=products[id]
 return `<article class="line">${photo(p.i)}<div><b>${p.name}</b><p>${money(price(p)*cart[id])}</p>${btn('minus:'+id,'−')} <input aria-label="Quantity" type="number" data-id="${id}" value="${cart[id]}" min="1" max="999"> ${btn('add:'+id,'+')}</div></article>`
 }).join('')+`<h2>Total · ${money(quote(cart,dealer()).total)}</h2><form id="order"><h3>Delivery</h3><input name="address" value="${esc(localStorage[prefix()+'address'])}" required minlength="6" placeholder="House, street, city and PIN"><input name="phone" placeholder="10-digit mobile number" required pattern="[0-9]{10}" inputmode="numeric"><div id="map"></div><p id="coords">Tap the map to drop a pin</p><input type="hidden" name="pin"><button class="primary" ${pending()?"disabled":""}>Place ${cloud?'':'demo '}order · Cash on delivery</button>${payControl()}</form>`
}
async function map(pin){
 const element=$('#map')
 const L=await import('leaflet')
 await import('leaflet/dist/leaflet.css')
 if(!element||element!==$('#map'))return
 const m=L.map(element).setView([13.022,80.224],13)
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors'}).addTo(m)
 let marker
 const selectPin=latlng=>{marker?.remove();marker=L.circleMarker(latlng).addTo(m);$('#coords').textContent=$('[name=pin]').value=latlng.lat.toFixed(5)+', '+latlng.lng.toFixed(5)}
 m.on('click',({latlng})=>selectPin(latlng))
 if(pin){const point=L.latLng(pin.split(',').map(Number));selectPin(point);m.panTo(point,{animate:false})}
}
function records(table,states){
 return data[table].filter(x=>admin()||x.owner===role).map(x=>`<article class="record"><section><b>${esc(x.id)}</b><em>${esc(x.status)}</em></section><p>${esc(x.owner)} · ${new Date(x.time).toLocaleString('en-IN')}</p>
 ${x.lines?.map(l=>esc(l.name)+' × '+l.n).join('<br>')||esc(x.issue)}<h3>${x.total?money(x.total)+' · '+esc(x.method||'COD'):esc(x.date)}</h3>${esc(x.address)} ${esc(x.pin)}<p>${esc(x.phone)}</p>
 ${admin()?states.filter(s=>s!==x.status).map(s=>btn('status:'+table+':'+x.id+':'+s,s)).join(' '):''}</article>`).join('')||'<p>Nothing here yet.</p>'
}
function body(){
 if(dealer()&&data.dealers[0]?.status!=='Approved')return '<h2>Dealer access</h2><p>'+esc(data.dealers[0]?.status||'Apply for wholesale pricing')+'</p>'+(!data.dealers.length?btn('apply','Request approval','primary'):'')+btn('logout','Switch role')
 switch(page){
 case 'Shop':return shop()
 case 'Cart':return basket()
 case 'Orders':return '<h2>Orders</h2>'+records('orders',['Confirmed','Shipped','Delivered','Cancelled'])
 case 'Dealers':return '<h2>Dealer applications</h2>'+records('dealers',['Approved','Rejected'])
 case 'Service':return '<h2>Service desk</h2>'+(admin()?'':btn('book','Book a visit','primary'))+records('tickets',['Scheduled','Completed'])
 case 'Profile':return `<h2>${role} profile</h2><form id="profile"><input name="name" required placeholder="Name" value="${esc(localStorage[prefix()+'name'])}"><input name="address" required placeholder="Delivery address" value="${esc(localStorage[prefix()+'address'])}"><button class="primary">Save profile</button></form>${cloud&&!dealer()?btn('apply','Apply for dealer access','primary'):''}${btn('logout',cloud?'Sign out':'Switch role')}`
 }
}
function render(){
 const saved=page==='Cart'&&$('#order')?Object.fromEntries(new FormData($('#order'))):null
 document.body.classList.toggle('dark',localStorage.theme==='dark')
 app.innerHTML=`<header><strong>${icon('droplets')} AquaFlow</strong>${btn('theme',icon(document.body.classList.contains('dark')?'sun':'moon'))}${role?(admin()?btn('logout','Sign out'):btn('go:Cart',icon('shopping-bag')+' '+count())):''}</header><main><small>${cloud?(import.meta.env.MODE==='emulator'?'FIREBASE EMULATOR':'FIREBASE'):'LOCAL DEMO'} · ${role||'CHOOSE A ROLE'}</small>${role?body():cloud?authForm():`<div class="welcome">${photo(1)}<h1>Welcome to AquaFlow</h1><p>Try a sample account</p>${['Customer','Dealer','Admin'].map(x=>btn('login:'+x,x+' '+icon('arrow-right'),'primary')).join('')}</div>`}</main>${role?'<nav>'+(admin()?['Orders','Dealers','Service']:['Shop','Orders','Service','Profile']).map(x=>btn('go:'+x,icon(tabs[x])+x,page===x?'selected':'')).join('')+'</nav>':''}`
 draw()
 if($('#map')){if(saved)for(const k of ['address','phone'])$('#order').elements[k].value=saved[k];map(saved?.pin)}
}

document.addEventListener('input',e=>{
 if(e.target.id==='search'){term=e.target.value;$('.grid').innerHTML=cards();draw()}
})
document.addEventListener('change',e=>{
 const id=e.target.dataset.id
 if(id!=null){cart[id]=Math.max(1,Math.min(999,Math.floor(+e.target.value)||1));render()}
})
document.addEventListener('click',async e=>{
 const action=e.target.closest('[data-a]')?.dataset.a
 if(!action)return
 const [a,b,c,d]=action.split(':')
 try{
 switch(a){
 case 'theme':localStorage.theme=localStorage.theme==='dark'?'light':'dark';break
 case 'logout':case 'login':if(cloud)return await fb.logout();sessionStorage.role=role=b||'';cart={};cat='All';term='';return navigate(admin()?'Orders':'Shop')
 case 'go':return navigate(b)
 case 'cat':cat=b;break
 case 'close':modal.close();return render()
 case 'view':{
 const p=products[b]
 return show(btn('zoom',photo(p.i),'zoom')+'<small>Tap image to zoom</small><h2>'+p.name+'</h2><p>'+p.category+' · '+money(price(p))+'</p>'+btn('add:'+b,'Add to bag','primary'))}
 case 'zoom':return $('.zoom').classList.toggle('large')
 case 'add':modal.close();cart[b]=Math.min(999,(cart[b]||0)+1);toast('In bag · '+count());break
 case 'minus':if(--cart[b]<=0)delete cart[b];break
 case 'apply':await sync('dealers',{id:'DL-001',owner:role,status:'Pending',time:Date.now(),issue:'Sample Water Supplies'});break
 case 'status':await sync(b,{id:c,status:d});break
 case 'book':return show(`<h2>Book a visit</h2><form id="ticket"><select name="issue"><option>Installation</option><option>Filter change</option><option>Repair</option></select><input name="address" placeholder="Service address" required><input type="date" name="date" min="${new Date().toLocaleDateString('sv-SE')}" required><input name="phone" placeholder="Mobile number" pattern="[0-9]{10}" required><button class="primary">Confirm booking</button></form>`)
 }
 render()
 }catch(err){toast(err.message)}
})
document.addEventListener('submit',async e=>{
 e.preventDefault()
 const f=e.target,values=Object.fromEntries(new FormData(f))
 if(f.id==='auth'){
 try{await fb.login(values,e.submitter.value==='create')}catch(err){toast(err.code||'Sign-in failed')}
 return
 }
 if(f.id==='profile'){for(const k in values)localStorage[prefix()+k]=values[k];return toast('Profile saved')}
 const order=f.id==='order',online=order&&e.submitter?.value==='razorpay'
 let id=(order?'AF-':'SV-')+crypto.randomUUID().slice(0,8).toUpperCase()
 const buttons=f.querySelectorAll('button[type=submit],button.primary')
 buttons.forEach(b=>b.disabled=true)
 try{
 if(online){
 const {checkout}=await import('./checkout')
 id=await checkout(fb,{...values,id,total:quote(cart,dealer()).total},cart)
 }else await sync(order?'orders':'tickets',{...values,id,owner:role,time:Date.now(),status:order?'Placed':'Requested',...(order?quote(cart,dealer()):{})})
 if(order){cart={};localStorage[prefix()+'address']=values.address}
 navigate(order?'Orders':'Service')
 show('<h2>'+(online?'Test payment verified':order?'Order placed':'Visit requested')+'</h2><p>'+id+'</p>'+btn('close','Done','primary'))
 }catch(err){if(order)render();else buttons.forEach(b=>b.disabled=false);toast(err.message)}
})
render()
if(cloud){
 import('./firebase-client').then(module=>{
 fb=module
 return fb.start(r=>{
 if(adminEntry&&r&&r!=='Admin'){fb.logout();toast('Sign in with an administrator account');return}
 paymentReady=false
 if(r&&r!=='Admin'){
  const uid=fb.uid()
  fb.payment({action:'availability'}).then(result=>{
   if(fb.uid()!==uid)return
   paymentReady=result.available
   if(page==='Cart'&&document.querySelector('button[value=razorpay]'))document.querySelector('button[value=razorpay]').outerHTML=payControl()
  }).catch(()=>{})
 }
 role=r;data={orders:[],tickets:[],dealers:[]};cart={};term='';cat='All';navigate(admin()?'Orders':'Shop')
 },(table,rows)=>{
 data[table]=rows
 if(table==='dealers'&&!admin()&&rows.length&&role!=='Dealer'){role='Dealer';cart={};navigate('Shop');return}
 if(!modal.open&&page!=='Cart'&&page!=='Profile')render()
 },e=>toast(e.code||'Firestore unavailable'))
 }).catch(()=>toast('Check Firebase configuration'))
}else{
sync().catch(()=>toast('Demo server unavailable'))
setInterval(()=>sync().catch(()=>{}),1200)

}
