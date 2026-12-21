const http=require('node:http'),fs=require('node:fs'),{Pool}=require('pg')
const {DASH_PASSWORD,REVIEW_KEY}=process.env
const demo=process.argv.includes('--demo')
if(!demo&&(!DASH_PASSWORD||!REVIEW_KEY))throw Error('Configure credenciais')
const db=new Pool({host:'postgres',user:'finance',database:'finance'})
const auth='Basic '+Buffer.from('raphael:'+DASH_PASSWORD).toString('base64')
http.createServer(async(req,res)=>{
 const end=(status,data,type='application/json')=>{
  res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN'})
  res.end(type==='application/json'?JSON.stringify(data):data)
 }
 if(!demo&&req.headers.authorization!==auth){
  res.setHeader('WWW-Authenticate','Basic realm="Finance AI"')
  return end(401,{})
 }
 try{
  const url=req.url
  if(url==='/')return end(200,fs.readFileSync('index.html'),'text/html; charset=utf-8')
  if(url==='/app.js')return end(200,fs.readFileSync('dist/app.js'),'text/javascript')
  if(url==='/data'){
   if(demo)return end(200,{demo:true})
   const rows=(await db.query('SELECT * FROM painel ORDER BY recebido DESC')).rows
   return end(200,{rows,cats:(await db.query('SELECT nome FROM categorias WHERE ativa ORDER BY nome')).rows.map(x=>x.nome)})
  }
  if(demo)return end(404,{})
  const match=url.match(/^\/file\/([a-f0-9]{64}\.(png|jpg|jpeg|pdf|mp3|wav|m4a|ogg))$/)
  if(match){
   const mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',pdf:'application/pdf',mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',ogg:'audio/ogg'}
   return end(200,fs.readFileSync('/originais/'+match[1]),mime[match[2]])
  }
  if(url==='/decision'&&req.method==='POST'&&req.headers['content-type']==='application/json'&&req.headers['x-review']==='1'){
   let body=''
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;if(body.length>4000)return end(413,{})}
   const data=JSON.parse(body)
   const r=await fetch('http://n8n:5678/webhook/finance-decisao',{method:'POST',headers:{'Content-Type':'application/json','X-Review-Key':REVIEW_KEY},body:JSON.stringify({...data,operador:'raphael'}),signal:AbortSignal.timeout(15000)})
   const result=await r.json()
   return end(r.ok&&result.status==='ok'?200:409,result)
  }
  end(404,{})
 }catch{end(503,{status:'indisponivel'})}
}).listen(4183,demo?'127.0.0.1':'0.0.0.0')
