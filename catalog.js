const models=['Cove RO','Onyx RO','Halo RO','Glacier RO','Summit top load','Slate bottom load','Mini tabletop','Steel cooler','RO booster','Surface pump','Bottle pump','Submersible pump','Sediment filter','Carbon block','RO membrane','Chrome faucet']
export const categories=['Purifiers','Dispensers','Pumps','Filters','Spares']
export const products=Array.from({length:64},(_,id)=>{
 const i=id%16,v=Math.floor(id/16),category=categories[i===15?4:i>>2]
 const size=i<4?[6,8,10,12][v]+' L':i<8?[3,5,7,10][v]+' L/h':(v+1)+' pc'
 const base=[8990,12490,9490,13900,5900,9999,3990,15490,1590,3300,599,2100,249,349,899,650][i]
 const price=i<8?base+v*850:base*(v+1)
 return {id,i,name:models[i]+' · '+size,category,price,wholesale:Math.round(price*.78)}
})
export function quote(cart,dealer){
 const lines=Object.entries(cart).map(([id,n])=>{
 const p=products[id]
 if(!p||!Number.isInteger(n)||n<1||n>999)throw Error('Choose a quantity from 1 to 999')
 return {id:p.id,name:p.name,n,price:dealer?p.wholesale:p.price}
 })
 if(!lines.length)throw Error('Cart is empty')
 return {lines,total:lines.reduce((s,l)=>s+l.n*l.price,0)}
}
