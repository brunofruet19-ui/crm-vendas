// apps.js - CRM Vendas & Visitas (Frontend)
// Autor: Perplexity AI
// Data: 12/08/2025
// ------------------------------------------------------
// Substitua a URL abaixo pela do seu Web App (Apps Script)
const API_BASE_URL = 'https://script.google.com/macros/s/AKfycbxlDfVc89Co5VIzN41L7qt4zUKXJ6HB1l7j9E7FJ2P251IzsLnZNzAwp8koeufUMGVi/exec';

const LOCALE = 'pt-BR';
const CURRENCY = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'BRL' });
const DATE_FMT = new Intl.DateTimeFormat(LOCALE);
const HOJE = new Date();

// Estado global
const state = {
  revendas: [],
  consultores: [],
  metas: [],
  vendas: [],
  visitas: [],
  filtros: {
    anomes: '',
    consultor: '',
    filial: '',
    linha: ''
  }
};

//-------------------------------------------------------
// Utilidades
//-------------------------------------------------------
const AnoMes = d => {
  const dt = new Date(d);
  return dt.getFullYear() * 100 + (dt.getMonth() + 1);
};
const fmtDate = d => DATE_FMT.format(new Date(d));
const money = v => CURRENCY.format(v);
const diffDias = d => Math.floor((HOJE - new Date(d)) / 8.64e7);

function toast(msg, tipo = 'success') {
  const wrap = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${tipo}`;
  el.innerHTML = `<span class="toast-message">${msg}</span>`;
  wrap.append(el);
  setTimeout(()=>el.remove(), 4e3);
}

//-------------------------------------------------------
// Fetch Genérico
//-------------------------------------------------------
async function getJson(route){
  const r = await fetch(`${API_BASE_URL}?path=${route}`);
  if(!r.ok) throw new Error(`Erro em ${route}`);
  return r.json();
}

//-------------------------------------------------------
// Carregar dados
//-------------------------------------------------------
async function load(){
  try{
    const [rev, cons, metas, vendas, visitas] = await Promise.all([
      getJson('revendas'),
      getJson('consultores'),
      getJson('metas'),
      getJson('vendas'),
      getJson('visitas')
    ]);
    state.revendas = rev;
    state.consultores = cons;
    state.metas = metas;
    state.vendas = vendas.map(v=>({...v, AnoMes: AnoMes(v.DataVenda)}));
    state.visitas = visitas;

    initFiltros();
    renderTudo();
    document.getElementById('loading-screen').classList.add('hidden');
  }catch(e){
    toast(e.message,'error');
  }
}

//-------------------------------------------------------
// Filtros
//-------------------------------------------------------
function initFiltros(){
  const selMes = document.getElementById('filter-anomes');
  [...new Set(state.vendas.map(v=>v.AnoMes))].sort().forEach(m=>{
    const o=document.createElement('option');
    o.value=m;
    o.text=`${String(m).slice(4)}/${String(m).slice(0,4)}`;
    selMes.add(o);
  });
  const selCons = document.getElementById('filter-consultor');
  state.consultores.forEach(c=>{
    const o=document.createElement('option');o.value=c.NomeConsultor;o.text=c.NomeConsultor;selCons.add(o);
  });
  const selFil = document.getElementById('filter-filial');
  [...new Set(state.revendas.map(r=>r.NomeFilial))].forEach(f=>{const o=document.createElement('option');o.value=f;o.text=f;selFil.add(o);});
  const selLin = document.getElementById('filter-linha');
  [...new Set(state.vendas.map(v=>v.LinhaProduto))].forEach(l=>{const o=document.createElement('option');o.value=l;o.text=l;selLin.add(o);});

  document.querySelectorAll('.filter-select').forEach(s=>s.onchange=e=>{state.filtros[s.id.replace('filter-','')]=e.target.value;renderTudo();});
}
function aplica(arr){
  const f=state.filtros;
  return arr.filter(x=>{
    if(f.anomes && x.AnoMes!=f.anomes) return false;
    if(f.consultor && (x.NomeConsultor||x.ID_Consultor)!=f.consultor) return false;
    if(f.filial && x.NomeFilial && x.NomeFilial!=f.filial) return false;
    if(f.linha && x.LinhaProduto && x.LinhaProduto!=f.linha) return false;
    return true;
  });
}

//-------------------------------------------------------
// Painel Geral
//-------------------------------------------------------
function painel(){
  const vend=aplica(state.vendas);
  const vis=aplica(state.visitas.map(v=>({...v,AnoMes:AnoMes(v.DataVisita)})));
  const fat=vend.reduce((s,v)=>s+Number(v.ValorTotal),0);
  const ticket=fat/[...new Set(vend.map(v=>v.ID_Revenda))].length||0;
  const metas=aplica(state.metas).reduce((s,m)=>s+Number(m.Meta_Faturamento),0);
  const perc=metas?fat/metas:0;
  document.getElementById('metric-faturamento').textContent=money(fat);
  document.getElementById('metric-visitas').textContent=vis.length;
  document.getElementById('metric-ticket').textContent=money(ticket);
  document.getElementById('metric-percentual-meta').textContent=(perc*100).toFixed(1)+'%';
}

//-------------------------------------------------------
// Vendas por Consultor
//-------------------------------------------------------
function vendasConsultor(){
  const vend=aplica(state.vendas);
  const mapFat={};
  vend.forEach(v=>{const nome=state.consultores.find(c=>c.ID_Consultor===v.ID_Consultor)?.NomeConsultor||v.ID_Consultor;mapFat[nome]=(mapFat[nome]||0)+Number(v.ValorTotal);});
  const metas=aplica(state.metas);
  const mapMeta={};
  metas.forEach(m=>{const nome=state.consultores.find(c=>c.ID_Consultor===m.ID_Consultor)?.NomeConsultor||m.ID_Consultor;mapMeta[nome]=(mapMeta[nome]||0)+Number(m.Meta_Faturamento);});

  const tbody=document.getElementById('vendas-table-body');tbody.innerHTML='';
  const labels=[],fatData=[],metaData=[];
  Object.keys(mapFat).forEach(n=>{
    const f=mapFat[n];const m=mapMeta[n]||0;const p=m?f/m:0;
    const tr=document.createElement('tr');
    tr.innerHTML=`<td>${n}</td><td>${money(f)}</td><td>${money(m)}</td><td>${(p*100).toFixed(1)}%</td><td>${p>=1?'✔️':'❗'}</td>`;
    tbody.append(tr);
    labels.push(n); fatData.push(f); metaData.push(m);
  });
  const ctx=document.getElementById('chart-vendas-consultor');
  if(ctx.chart) ctx.chart.destroy();
  ctx.chart=new Chart(ctx,{type:'bar',data:{labels,datasets:[{label:'Faturamento',data:fatData,backgroundColor:'#059669'},{label:'Meta',data:metaData,backgroundColor:'#d97706'}]},options:{responsive:true,maintainAspectRatio:false,plugins:{tooltip:{callbacks:{label:c=>money(c.parsed.y)}}}}});
}

//-------------------------------------------------------
// Radar Visitas
//-------------------------------------------------------
function radar(){
  const last={};
  state.visitas.forEach(v=>{if(!last[v.NomeRevenda]||v.DataVisita>last[v.NomeRevenda])last[v.NomeRevenda]=v.DataVisita;});
  const tbody=document.getElementById('radar-table-body');tbody.innerHTML='';
  state.revendas.forEach(r=>{
    const ult=last[r.NomeRevenda];const dias=ult?diffDias(ult):NaN;
    let lbl='Sem Dados',cls='sem-dados';
    if(!isNaN(dias)){ if(dias<=15){lbl='Verde';cls='verde';}else if(dias<=30){lbl='Amarelo';cls='amarelo';}else{lbl='Vermelho';cls='vermelho';} }
    const tr=document.createElement('tr');
    tr.innerHTML=`<td>${r.NomeRevenda}</td><td>${ult?fmtDate(ult):'-'}</td><td>${isNaN(dias)?'-':dias}</td><td><span class='status-badge status-${cls}'>${lbl}</span></td><td><button class='btn-secondary btn-sm' onclick="openVisitaModal('${r.NomeRevenda}')">Nova Visita</button></td>`;
    tbody.append(tr);
  });
}

//-------------------------------------------------------
// Impacto & ROI
//-------------------------------------------------------
function impacto(){
  const impactos=[];
  state.visitas.forEach(v=>{
    const revId=state.revendas.find(r=>r.NomeRevenda===v.NomeRevenda)?.ID_Revenda;
    const d=new Date(v.DataVisita);
    const antesI=new Date(d);antesI.setDate(d.getDate()-20);
    const antesF=new Date(d);antesF.setDate(d.getDate()-1);
    const depoisF=new Date(d);depoisF.setDate(d.getDate()+20);
    const vendasAntes=state.vendas.filter(x=>x.ID_Revenda===revId && new Date(x.DataVenda)>=antesI && new Date(x.DataVenda)<=antesF).reduce((s,x)=>s+Number(x.ValorTotal),0);
    const vendasDepois=state.vendas.filter(x=>x.ID_Revenda===revId && new Date(x.DataVenda)>=d && new Date(x.DataVenda)<=depoisF).reduce((s,x)=>s+Number(x.ValorTotal),0);
    if(vendasAntes===0)return;
    impactos.push({impacto:(vendasDepois-vendasAntes)/vendasAntes,inc:vendasDepois-vendasAntes,acao:v.AcaoRealizada});
  });
  const impMed=impactos.reduce((s,i)=>s+i.impacto,0)/(impactos.length||1);
  const incTot=impactos.reduce((s,i)=>s+i.inc,0);
  const taxa=impactos.filter(i=>i.impacto>0).length/(impactos.length||1);
  document.getElementById('metric-impacto').textContent=(impMed*100).toFixed(1)+'%';
  document.getElementById('metric-vendas-influenciadas').textContent=money(incTot);
  document.getElementById('metric-taxa-conversao').textContent=(taxa*100).toFixed(1)+'%';

  const map={};
  impactos.forEach(i=>i.acao.split(/[,;]+/).forEach(a=>{a=a.trim(); if(!a)return; (map[a]=map[a]||[]).push(i);}));
  const tbody=document.getElementById('ranking-table-body');tbody.innerHTML='';
  Object.keys(map).forEach(a=>{
    const arr=map[a];
    const qtd=arr.length;
    const imp=arr.reduce((s,i)=>s+i.impacto,0)/qtd;
    const roi=arr.reduce((s,i)=>s+i.inc,0);
    const tr=document.createElement('tr');
    tr.innerHTML=`<td>${a}</td><td>${qtd}</td><td>${(imp*100).toFixed(1)}%</td><td>${money(roi)}</td>`;
    tbody.append(tr);
  });
}

//-------------------------------------------------------
// Visita Modal
//-------------------------------------------------------
function openVisitaModal(nome=''){
  document.getElementById('modal-nova-visita').classList.add('show');
  if(nome) document.getElementById('visita-revenda').value=nome;
}
function closeModal(id){ document.getElementById(id).classList.remove('show'); }

async function salvarVisita(ev){
  ev.preventDefault();
  const data=document.getElementById('visita-data').value;
  const cons=document.getElementById('visita-consultor').value;
  const rev=document.getElementById('visita-revenda').value;
  const obs=document.getElementById('visita-observacoes').value;
  const acoes=[...document.querySelectorAll('#acoes-checkboxes input:checked')].map(x=>x.value).join('; ');
  if(!data||!cons||!rev){toast('Preencha todos os campos','warning');return;}
  try{
    await fetch(`${API_BASE_URL}?path=visitas`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({DataVisita:data,NomeConsultor:cons,NomeRevenda:rev,AcaoRealizada:acoes,Observacoes:obs})});
    toast('Visita salva');
    state.visitas.push({DataVisita:data,NomeConsultor:cons,NomeRevenda:rev,AcaoRealizada:acoes,Observacoes:obs});
    closeModal('modal-nova-visita');
    renderTudo();
  }catch(e){toast(e.message,'error');}
}

document.getElementById('form-nova-visita').onsubmit=salvarVisita;

document.getElementById('btn-nova-visita').onclick=()=>openVisitaModal();
document.getElementById('btn-nova-revenda').onclick=()=>document.getElementById('modal-nova-revenda').classList.add('show');

//-------------------------------------------------------
// Navegação
//-------------------------------------------------------
document.querySelectorAll('.nav-item').forEach(b=>b.onclick=e=>{
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  e.currentTarget.classList.add('active');
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+e.currentTarget.dataset.page).classList.add('active');
});

//-------------------------------------------------------
// Render geral
//-------------------------------------------------------
function renderTudo(){painel();vendasConsultor();radar();impacto();}

// Iniciar
load();