import http from 'node:http'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
const key=process.env.MIDTRANS_SERVER_KEY,html=readFileSync(new URL('KasirHub.html',import.meta.url),'utf8')
const catalog=[{"name": "Es Kopi Susu", "price": 24000, "cost": 10000, "category": 1, "photo": 0}, {"name": "Caffè Latte", "price": 26000, "cost": 11000, "category": 1, "photo": 1}, {"name": "Butter Croissant", "price": 22000, "cost": 9000, "category": 3, "photo": 2}, {"name": "Matcha Latte", "price": 28000, "cost": 13000, "category": 2, "photo": 3}, {"name": "Americano", "price": 18000, "cost": 7000, "category": 1, "photo": 4}, {"name": "Fudge Brownie", "price": 20000, "cost": 9000, "category": 3, "photo": 5}, {"name": "Cappuccino", "price": 25000, "cost": 11000, "category": 1, "photo": 6}, {"name": "Berry Cheesecake", "price": 35000, "cost": 16000, "category": 3, "photo": 7}, {"name": "Chocolate Shake", "price": 30000, "cost": 14000, "category": 2, "photo": 8}, {"name": "Choco Cookies", "price": 15000, "cost": 6000, "category": 3, "photo": 9}, {"name": "Donat Cokelat", "price": 16000, "cost": 6500, "category": 3, "photo": 10}]
import {DatabaseSync} from 'node:sqlite'
import {fileURLToPath} from 'node:url'
const db=new DatabaseSync(fileURLToPath(new URL('kasir.sqlite',import.meta.url)))
import {scrypt, timingSafeEqual, createHash} from 'node:crypto'
import {promisify} from 'node:util'
const hash=promisify(scrypt)
const digest=s=>createHash('sha256').update(s).digest('hex')
const login=readFileSync(new URL('login.html',import.meta.url))
db.exec(`CREATE TABLE IF NOT EXISTS shops(id TEXT PRIMARY KEY,email TEXT UNIQUE,salt TEXT,secret BLOB,rev INTEGER,data TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,shop TEXT,expires INTEGER)`)
function read(shop){
 const {rev,data}=db.prepare('SELECT rev,data FROM shops WHERE id=?').get(shop)
 return {shop,rev,state:JSON.parse(data),sandbox:!!key}
}
const valid=s=>typeof s==='string'&&s.trim().length>0&&s.length<=50&&!/[<>&"'\x00-\x1f]/.test(s)
const attempts=new Map()
async function authenticate({email,password,name,sample},register,res,send){
 if(typeof email!=='string'||email.length>160||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<10||password.length>128)return send({},400)
 email=email.toLowerCase().trim()
 const now=Date.now(),recent=(attempts.get(email)||[]).filter(t=>now-t<60000)
 if(recent.length>=8)return send({},429)
 attempts.set(email,[...recent,now])
 let account=db.prepare('SELECT id,salt,secret FROM shops WHERE email=?').get(email)
 const salt=account?.salt||randomUUID()
 const secret=await hash(password,salt,64,{N:32768,maxmem:67108864})
 if(register){
 if(!valid(name))return send({error:'name'},400)
 if(account)return send({error:'existing'},409)
 account={id:randomUUID()}
 const state={name:name.trim(),products:sample?catalog:[],stock:sample?[32,25,14,18,36,8,26,5,15,21,9]:[],sales:[],expenses:[]}
 db.prepare('INSERT INTO shops VALUES(?,?,?,?,0,?)').run(account.id,email,salt,secret,JSON.stringify(state))
 }else if(!account||!timingSafeEqual(secret,account.secret))return send({},401)
 attempts.delete(email)
 const token=randomUUID()
 db.prepare('DELETE FROM sessions WHERE expires<=?').run(now)
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),account.id,now+43200000)
 res.setHeader('Set-Cookie','kh='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200')
 send({ok:true})
}
function checkout(state,items,discount){
 if(!items||Array.isArray(items)||!Object.keys(items).length)throw Error()
 let amount=0
 for(const [i,n] of Object.entries(items)){
 if(!/^([0-9]|[1-9][0-9]+)$/.test(i)||!state.products[i]||!Number.isInteger(n)||n<1||n>state.stock[i])throw Error()
 amount+=state.products[i].price*n}
 if(!Number.isSafeInteger(amount)||!Number.isInteger(discount)||discount<0||discount>amount)throw Error()
 return amount-discount
}
function sell(state,items,discount,method,cash,id=randomUUID()){
 const amount=checkout(state,items,discount)
 if(!Number.isSafeInteger(cash)||cash<amount)throw Error()
 for(const i in items)state.stock[i]-=items[i]
 state.sales.push({lines:Object.fromEntries(Object.keys(items).map(i=>[i,state.products[i]])),items,discount,method,cash,id,amount,time:new Date().toLocaleString('id-ID')})
 delete state.pending
}
const domain=process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN||'app.github.dev'
const host=process.env.CODESPACES==='true'&&domain&&process.env.CODESPACE_NAME ? process.env.CODESPACE_NAME+'-8787.'+domain : ''
http.createServer(async(req,res)=>{
 const send=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 if(!['127.0.0.1:8787','localhost:8787',host].includes(req.headers.host))return send({},403)
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 const token=digest(req.headers.cookie?.match(/(?:^|; *)kh=([^;]+)/)?.[1]||'')
 const shop=db.prepare('SELECT shop FROM sessions WHERE token=? AND expires>?').get(token,Date.now())?.shop
 if(req.url.split('?')[0]==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(shop?html:login)}
 if(req.url==='/store')return shop?send(read(shop)):send({},401)
 // The port proxy may rewrite Origin to the loopback address.
 const site=req.headers['sec-fetch-site']
 const origins=['http://localhost:8787','http://127.0.0.1:8787']
 if(host)origins.push('https://'+host)
 const sameSiteRequest=site==='same-origin' && (host||req.headers.origin==='http://'+req.headers.host)
 if(req.method!=='POST'||(site&&site!=='same-origin')||(!sameSiteRequest&&!origins.includes(req.headers.origin)))return send({error:'origin'},403)
 try{
 let body=''
 for await(const chunk of req){body+=chunk;if(body.length>4096)return send({},413)}
 const input=JSON.parse(body)
 if(['/register','/login'].includes(req.url))return await authenticate(input,req.url==='/register',res,send)
 if(!shop)return send({},401)
 if(req.url==='/logout'){db.prepare('DELETE FROM sessions WHERE token=?').run(token);res.setHeader('Set-Cookie','kh=; Path=/; Max-Age=0');return send({})}
 if(input.shop!==shop)return send({},403)
 const {items,discount,id,rev,method,cash,n,index,type}=input
 let snapshot=read(shop),state=snapshot.state
 if(rev!==snapshot.rev)return send({},409)
 function commit(extra={}){
 const result=db.prepare('UPDATE shops SET rev=rev+1,data=? WHERE id=? AND rev=?').run(JSON.stringify(state),shop,rev)
 if(!result.changes)return send({},409)
 return send({...read(shop),...extra})}
 if(state.pending){
 if(req.url==='/release'&&id===state.pending.id){delete state.pending;return commit()}
 if(req.url!=='/status'||id!==state.pending.id)return send({},409)
 }else{
 if(req.url==='/product'){
 const {name,price,cost,category}=input
 if(!valid(name)||![price,cost,n].every(x=>Number.isInteger(x)&&x>=0&&x<=1e8)||price<1||n>99999||![1,2,3,4].includes(category))return send({},400)
 const product={name:name.trim(),price,cost,category,photo:-1}
 if(index===-1){state.products.push(product);state.stock.push(n)}
 else if(Number.isInteger(index)&&state.products[index]){
 const old=state.products[index]
 state.products[index]={...product,cost:old.cost,photo:old.photo}
 }else return send({},400)
 return commit()}
 if(req.url==='/sale'&&(method==='Tunai'||(!key&&['QRIS (demo)','Virtual Account (demo)','E-wallet (demo)'].includes(method)))){
 sell(state,items,discount,method,cash);return commit()}
 if(req.url==='/stock'&&Number.isInteger(index)&&index>=0&&index<state.products.length&&Number.isInteger(n)&&n>0&&n<=9999){
 state.stock[index]+=n;return commit()}
 if(req.url==='/expense'&&['Transportasi','Listrik','Sewa','Gaji'].includes(type)&&Number.isSafeInteger(n)&&n>0&&n<=1e10){
 state.expenses.push({type,amount:n});return commit()}
 if(req.url!=='/snap')return send({},400)
 }
 if(!key)return send({},403)
 const call=async(url,options={})=>{
 const r=await fetch(url,{...options,headers:{Authorization:'Basic '+Buffer.from(key+':').toString('base64'),'Content-Type':'application/json',Accept:'application/json'},signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error()
 return r.json()}
 if(req.url==='/snap'){
 const amount=checkout(state,items,discount)
 if(!amount)return send({},400)
 const order_id='KH-'+randomUUID()
 const result=await call('https://app.sandbox.midtrans.com/snap/v1/transactions',{method:'POST',body:JSON.stringify({transaction_details:{order_id,gross_amount:amount}})})
 if(new URL(result.redirect_url).hostname!=='app.sandbox.midtrans.com')throw Error()
 state.pending={id:order_id,url:result.redirect_url,cart:items,discount,amount};return commit()}
 if(req.url==='/status'&&/^KH-[a-f0-9-]{36}$/.test(id)){
 const a=await call('https://api.sandbox.midtrans.com/v2/'+id+'/status')
 if(a.order_id!==id)throw Error()
 const paid=a.status_code=='200'&&['settlement','capture'].includes(a.transaction_status)&&(a.fraud_status==='accept'||(!a.fraud_status&&a.transaction_status==='settlement'))
 const pending=state.pending
 if(Number(a.gross_amount)!==pending.amount)throw Error()
 if(paid){sell(state,pending.cart,pending.discount,'Midtrans Sandbox',pending.amount,id);return commit({paid:true})}
 if(['deny','expire','cancel','failure'].includes(a.transaction_status)){delete state.pending;return commit({failed:true})}
 return send({paid:false})}
 send({},404)
 }catch{send({},502)}
}).listen(8787,host?'0.0.0.0':'127.0.0.1',()=>console.log('KasirHub http://127.0.0.1:8787',key?'Sandbox':'Tunai'))
