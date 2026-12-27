import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import Excel from 'exceljs'
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const pending=r=>['revisao','possivel_duplicata'].includes(r.estado)
const value=r=>r.confirmado??r.resultado?.centavos
const cat=r=>r.final||r.resultado?.categoria||''
const sum=a=>a.reduce((s,r)=>s+(r.confirmado||0),0)
const names={aprovado:'Aprovado',revisao:'Revisão',possivel_duplicata:'Possível duplicata',rejeitado:'Rejeitado',erro:'Erro',pendente:'Na fila',processando:'Processando',recebido:'Recebido'}
function sample(){
 const cats=['alimentacao','transporte','servicos','educacao','outros']
 return {demo:true,cats,rows:['Mercado Central','Padaria','Metrô','Café Aurora','Internet','Livraria','Táxi','Mercado Central'].map((title,i)=>{
 const centavos=[4290,null,850,1250,12990,7900,3100,4290][i],categoria=cats[[0,0,1,0,2,3,1,0][i]]
 return {id:String(i),texto:title+'\n'+(centavos?'TOTAL '+money(centavos):'Valor ilegível'),estado:i===7?'possivel_duplicata':i<3?'revisao':'aprovado',recebido:new Date(Date.now()-86400000*i*6).toISOString(),origem:i===2?'audio':'ocr',resultado:{centavos,categoria,estabelecimento:title},confirmado:i>2&&i<7?centavos:null}
 })}
}
async function download(rows,xlsx){
 const data=[['ID','Recebido','Estado','Categoria','Proposta (centavos)','Aprovado (centavos)','Decisão','Operador','Data da decisão'],...rows.map(r=>[r.id,r.recebido,r.estado,cat(r),r.resultado?.centavos,r.confirmado,r.acao,r.operador,r.data])]
 const wb=new Excel.Workbook()
 wb.addWorksheet('Despesas').addRows(data)
 const content=xlsx?await wb.xlsx.writeBuffer():'\ufeff'+data.map(line=>line.map(v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content]));a.download='finance.'+(xlsx?'xlsx':'csv');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function App(){
 const [db,set]=useState({rows:[],cats:[]}),[id,pick]=useState(''),[status,filter]=useState(''),[group,choose]=useState(''),[month,period]=useState(''),[msg,note]=useState(''),[busy,lock]=useState(false)
 async function load(){
  try{const r=await fetch('/data');if(!r.ok)throw Error();const d=await r.json();set(d.demo?sample():d)}
  catch{note('Falha ao carregar a fila. Verifique banco e credenciais.')}
 }
 useEffect(()=>{load()},[])
 const rows=db.rows.filter(r=>(!status||status===r.estado)&&(!group||group===cat(r))&&r.recebido.startsWith(month))
 const current=rows.find(r=>r.id===id)||rows[0],ok=rows.filter(r=>r.estado==='aprovado'),queue=rows.filter(pending)
 const stats=[['Total aprovado',money(sum(ok))],['A conferir',queue.length],['Propostas em revisão',money(queue.reduce((s,r)=>s+(value(r)||0),0))],['Ticket médio',ok.length?money(sum(ok)/ok.length):'—'],['Possíveis duplicatas',queue.filter(r=>r.estado==='possivel_duplicata').length]]
 async function decide(e){
  e.preventDefault()
  const a=e.nativeEvent.submitter.value,r=current,f=new FormData(e.target),amount=f.get('valor').trim()
  if(a==='editar'&&(!/^\d{1,7},\d{2}$/.test(amount)||!Number(amount.replace(',',''))||!f.get('categoria')))return note('Informe categoria e valor positivo no formato 42,90.')
  const p={id:r.id,acao:a,versao:r.versao,centavos:a==='editar'?Number(amount.replace(',','')):r.resultado?.centavos,categoria:f.get('categoria')}
  lock(true)
  try{
   if(db.demo)set({...db,rows:db.rows.map(x=>x===r?{...r,estado:a==='rejeitar'?'rejeitado':'aprovado',confirmado:a==='rejeitar'?null:p.centavos,final:a==='editar'?p.categoria:cat(r),acao:a,operador:'Demo',data:new Date().toISOString()}:x)})
   else{
    const resp=await fetch('/decision',{method:'POST',headers:{'Content-Type':'application/json','X-Review':'1'},body:JSON.stringify(p)})
    if(!resp.ok)throw Error()
    await load()
   }
   note(db.demo?'Simulação local atualizada.':'Decisão registrada.')
  }catch{note('Decisão não confirmada. Atualize e confira a fila antes de repetir.')}finally{lock(false)}
 }
 return <><header><b><i>◈</i> LedgerFlow</b><span className="notice">{db.demo?'DEMO · dados fictícios':'Revisão local'}</span><button onClick={()=>document.body.classList.toggle('dark')}>Alternar tema</button></header>
 <main><h1>Conferência de despesas</h1><small>Somente valores aprovados entram no total. Datas de recebimento em UTC.</small>
 <div className="flex"><select onChange={e=>filter(e.target.value)}><option value="">Todos os estados</option>{Object.entries(names).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <select onChange={e=>choose(e.target.value)}><option value="">Todas as categorias</option>{db.cats.map(k=><option key={k}>{k}</option>)}</select>
 <input type="month" onChange={e=>period(e.target.value)}/><div className="grow"/><button onClick={load}>{db.demo?'Reiniciar':'Atualizar'}</button><button onClick={()=>download(rows,false)}>CSV</button><button onClick={()=>download(rows,true)}>Excel</button></div>
 <div className="stats">{stats.map(([k,v],i)=><section key={k}><small>{k}</small><b className={!i?'green':''}>{v}</b></section>)}</div>
 <div role="status">{msg}</div><div className="grid"><section><h2>Documentos · {rows.length}</h2><div className="list">{rows.map(r=><button key={r.id} className={'row '+(r===current?'selected':'')} onClick={()=>{pick(r.id);note('')}}><span>{r.resultado?.estabelecimento||r.origem+' · '+r.id.slice(0,8)}<small>{r.recebido.slice(0,10)} · {cat(r)||'Sem categoria'}</small></span><span>{value(r)?money(value(r)):'—'}<small>{names[r.estado]}</small></span></button>)}</div></section>
 <section><h2>Conferência individual</h2>{current?<><small>{current.origem} · {names[current.estado]}</small>
 {current.arquivo&&(/\.pdf$/.test(current.arquivo)?<iframe title="Original" src={'/file/'+current.arquivo}/>:current.origem==='audio'?<audio controls src={'/file/'+current.arquivo}/>:<img alt="Original" src={'/file/'+current.arquivo}/>)}
 <pre>{current.texto||'Sem texto extraído'}</pre>
 {current.resultado?.motivo||current.resultado?.evidencia&&'Evidência • '+current.resultado.evidencia}
 {pending(current)?<form key={current.id} onSubmit={decide}><p>Compare com a origem. Para mudar valor ou categoria, use “Salvar correção”.</p><div className="flex">
 <label>Valor em reais<input name="valor" defaultValue={value(current)?(value(current)/100).toFixed(2).replace('.',','):''}/></label>
 <label>Categoria<select name="categoria" defaultValue={cat(current)}><option value="">Selecionar</option>{db.cats.map(k=><option key={k}>{k}</option>)}</select></label></div>
 <div className="flex"><button className="primary" disabled={busy||!value(current)} value="aprovar">Aprovar original</button><button disabled={busy} value="editar">Salvar correção</button><button className="red" disabled={busy} value="rejeitar">Rejeitar</button></div></form>:<p>{current.acao} {current.operador} {current.data}</p>}</>:'Nenhum documento'}</section>
 {['Categoria','Mês'].map((title,i)=><section key={title}><h2>Aprovados por {title.toLowerCase()}</h2>{Object.entries(Object.groupBy(ok,r=>i?r.recebido.slice(0,7):cat(r))).sort().map(([k,v])=><div key={k}>{k} · {money(sum(v))}<progress max={sum(ok)} value={sum(v)}/></div>)}</section>)}</div></main></>
}
createRoot(document.getElementById('root')).render(<App/>)
