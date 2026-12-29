// Executado também no nó Validar. Regenerar JSON após editar.
function validar(m,raw){
 const pendente=motivo=>({motivo})
 if(m.truncado||!m.texto.trim())return pendente('Texto incompleto')
 let v
 try{v=JSON.parse(raw)}catch{return pendente('Resposta inválida')}
 if(!v||!Array.isArray(m.categorias)||!m.categorias.includes(v.categoria))return pendente('Categoria inválida')
 let s=m.texto.normalize('NFKC').toLowerCase().replace(/\b\d{4}-\d{2}-\d{2}\b/g,' ')
 if(/us\$|usd|eur|€|£|dólar|estorno|reembolso|[−–—-]\s*(?:r\$\s*)?\d|\d,\d\d\s*[-−]|\(\s*(?:r\$\s*)?[\d.]+,\d{2}\s*\)/i.test(s))return pendente('Verifique moeda ou sinal')
 if(m.origem==='audio'){
  const u='zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove'.split(' ')
  const d='x x vinte trinta quarenta cinquenta sessenta setenta oitenta noventa'.split(' ')
  const num=x=>/^\d{1,2}$/.test(x)?Number(x):u.includes(x)?u.indexOf(x):d.includes(x)&&x!=='x'?10*d.indexOf(x):NaN
  const pair=(a,b)=>b?num(a)+num(b):num(a)
  const match=s.match(/^\s*(?:hoje )?(?:gastei |paguei )?(\w+|três)(?: e (\w+|três))? (?:reais|real)(?: e (\w+|três)(?: e (\w+|três))? centavos?)?(?: (?:no|na|em) [a-zá-ú]+)?[.!]?\s*$/u)
  if(match){
   const [,a,b,c,e]=match
   if((b&&!(num(a)>=20&&num(b)<10))||(e&&!(num(c)>=20&&num(e)<10)))return pendente('Fala ambígua')
   s=pair(a,b)+','+String(c?pair(c,e):0).padStart(2,'0')
   if(s.includes('NaN'))return pendente('Fala fora do padrão')
  }
 }
 // OCR pode separar o prefixo de subtotal com espaços ou hífen.
 s=s.replace(/\bsub[\s-]+total\b/g,'subtotal')
 const all=[...s.matchAll(/(?<![\d.,])(?:\d{1,3}(?:\.\d{3})+|\d{1,7}),\d{2}(?!\d|[.,](?!\s|$))/g)]
 const totals=all.filter(x=>/\b(?:total(?: a pagar)?|valor final)\s*[:=]?\s*(?:r\$\s*)?$/.test(s.slice(0,x.index)))
 const x=totals.length===1?totals[0]:all.length===1?all[0]:null
 if(!x||/\d\s+$/.test(s.slice(0,x.index))||/^\s*%/.test(s.slice(x.index+x[0].length))||(!totals.length&&/troco|desconto|sub\s*total|pago|parcela|imposto|taxa|%/.test(s)))return pendente('Total ambíguo')
 const valor=x[0].replaceAll('.',''),centavos=Number(valor.replace(',',''))
 if(centavos<1||centavos>999999999||v.valor!==valor)return pendente('Valor divergente')
 // Preserve a decisão do operador quando o texto e a categoria entrarem em conflito.
 if(/\buber\b/.test(s)&&!/\buber\s*eats\b/.test(s)&&/\b(corrida|viagem|trajeto)\b/.test(s)&&v.categoria!=='transporte')
  return pendente('Confira a categoria da corrida de Uber')
 const campo=k=>typeof v[k]==='string'&&v[k]&&m.texto.toLowerCase().includes(v[k].toLowerCase())?v[k].slice(0,90):null
 return {centavos,categoria:v.categoria,moeda:'BRL',evidencia:x[0],estabelecimento:campo('estabelecimento'),data:campo('data'),cnpj:campo('cnpj'),documento:campo('documento')}
}
module.exports=validar
