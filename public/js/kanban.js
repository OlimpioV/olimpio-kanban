// ── QUADRO KANBAN ──
// Desenho do quadro e da lista, arrastar e soltar (cards e colunas), gestao das colunas,
// menu de acoes do card, novo card e arquivados.

function renderView(){if(viewMode==="lista")renderLista();else renderKanban();}

// ── ARRASTAR E SOLTAR ──
let dragCardId=null,dragColId=null,_dOvColId=null,_dOvIdx=null;
function onDragStart(e,id){dragCardId=id;e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",id);setTimeout(()=>{const el=document.getElementById("card-"+id);if(el)el.classList.add("dragging");},0);}
function onDragEnd(e,id){const el=document.getElementById("card-"+id);if(el)el.classList.remove("dragging");limparIndicadores();dragCardId=null;_dOvColId=null;_dOvIdx=null;}
function limparIndicadores(){document.querySelectorAll(".drop-ind.on").forEach(el=>el.classList.remove("on"));}
function onColDragOver(e,colId){
  e.preventDefault();
  if(dragColId){e.dataTransfer.dropEffect="move";return;}
  if(!dragCardId)return;
  const colEl=document.getElementById("col-cards-"+colId);if(!colEl)return;
  const els=Array.from(colEl.querySelectorAll(".card:not(.dragging)"));
  let idx=els.length;
  for(let i=0;i<els.length;i++){const r=els[i].getBoundingClientRect();if(e.clientY<r.top+r.height/2){idx=i;break;}}
  if(_dOvColId===colId&&_dOvIdx===idx)return;
  _dOvColId=colId;_dOvIdx=idx;limparIndicadores();
  const ind=document.getElementById("ind-"+colId+"-"+idx);if(ind)ind.classList.add("on");
}
function onColDragLeave(e,colId){const el=document.getElementById("col-cards-"+colId);if(!el)return;const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){limparIndicadores();_dOvColId=null;_dOvIdx=null;}}
function onColDrop(e,colId){
  e.preventDefault();e.stopPropagation();limparIndicadores();
  if(dragColId){soltarColuna(colId);return;}
  const cid=dragCardId;if(!cid)return;dragCardId=null;
  const pos=(_dOvColId===colId)?_dOvIdx:null;_dOvColId=null;_dOvIdx=null;
  if(agruparPor==="prazo"){soltarNoPrazo(colId,cid,pos);return;}
  const card=cards.find(c=>c.id===cid);if(!card)return;
  const col=cards.filter(c=>c.status===colId&&c.id!==cid&&!c.arquivado).sort(porOrdem);
  col.splice(pos!=null?pos:col.length,0,card);
  card.status=colId;col.forEach((c,i)=>{c.ordem=i;});
  renderKanban();
  apiSalvarCards(col).catch(err=>toast("Erro ao salvar: "+err.message,true));
}
// Colunas so podem ser arrastadas pelo cabecalho
function onColDragStart(e,colId){if(dragCardId)return;dragColId=colId;e.dataTransfer.effectAllowed="move";setTimeout(()=>{const el=document.getElementById("col-hdr-"+colId);if(el)el.classList.add("arrastando");},0);}
function onColDragEnd(e,colId){dragColId=null;const el=document.getElementById("col-hdr-"+colId);if(el)el.classList.remove("arrastando");}
function soltarColuna(alvoId){
  const de=COLS.findIndex(c=>c.id===dragColId),para=COLS.findIndex(c=>c.id===alvoId);
  dragColId=null;
  if(de<0||para<0||de===para)return;
  const lista=colunasOrdenadas();const ini=lista.findIndex(c=>c.id===COLS[de].id),fim=lista.findIndex(c=>c.id===alvoId);
  const mov=lista.splice(ini,1)[0];lista.splice(fim,0,mov);lista.forEach((c,i)=>{c.ordem=i;});
  COLS=lista;renderKanban();
  apiSalvarColunas().catch(err=>toast("Erro ao salvar a ordem: "+err.message,true));
}

// ── AGRUPAR POR PRAZO ──
function prazoGrupo(card){
  if(cardConcluido(card))return "concluida";
  const d=card.data_fim;if(!d)return "sem_prazo";
  const hoje=hojeStr();
  if(d<=hoje)return "hoje";
  if(d===addDias(hoje,1))return "amanha";
  return "semana";
}
function prazoOrdenar(a,b){
  const oa=a.ordem_prazo,ob=b.ordem_prazo;
  if(oa!=null&&ob!=null)return oa-ob;
  if(oa!=null)return -1;if(ob!=null)return 1;
  const da=a.data_fim||"9999-99-99",db=b.data_fim||"9999-99-99";if(da!==db)return da<db?-1:1;
  return (a.titulo||"").localeCompare(b.titulo||"");
}
function soltarNoPrazo(colId,cid,pos){
  const card=cards.find(c=>c.id===cid);if(!card)return;
  const hoje=hojeStr();
  if(colId==="hoje")card.data_fim=hoje;
  else if(colId==="amanha")card.data_fim=addDias(hoje,1);
  else if(colId==="semana")card.data_fim=addDias(hoje,2);
  else if(colId==="sem_prazo")card.data_fim=null;
  else if(colId==="concluida")card.status=colConcluidaId();
  if(colId!=="concluida"&&cardConcluido(card))card.status=colAndamentoId();
  const grupo=getFiltered().filter(c=>prazoGrupo(c)===colId&&c.id!==cid).sort(prazoOrdenar);
  grupo.splice(pos!=null?Math.min(pos,grupo.length):grupo.length,0,card);
  grupo.forEach((c,i)=>{c.ordem_prazo=i;});
  renderKanban();
  apiSalvarCards(grupo).catch(err=>toast("Erro ao salvar: "+err.message,true));
}

// ── CARD NO QUADRO ──
function prazoBadgeHTML(card){
  if(!card.data_fim&&!card.data_inicio)return "";
  const txt=card.data_inicio&&card.data_fim?fmtDataCurta(card.data_inicio)+" a "+fmtDataCurta(card.data_fim):(card.data_fim?fmtDataCurta(card.data_fim):"Começou: "+fmtDataCurta(card.data_inicio));
  const cls=cardConcluido(card)?" bdg-ok-fundo":(cardVencido(card)?" bdg-atraso":(card.data_fim===hojeStr()?" bdg-hoje":""));
  return '<span class="bdg bdg-data'+cls+'" title="'+escHTML(txt)+'">'+ic("clock")+'<span class="bdg-tx">'+escHTML(txt)+'</span></span>';
}
let etiquetasAbertas=false; // clicar numa etiqueta mostra/esconde o nome em todos os cards
function alternarEtiquetas(e){e.stopPropagation();etiquetasAbertas=!etiquetasAbertas;renderKanban();}
function cardHTML(card){
  const ok=cardConcluido(card);
  const etqs=(card.etiquetas||[]).map(id=>{const et=etiquetaPorId(id);if(!et)return "";return '<span class="lbar'+(etiquetasAbertas?' exp':'')+'" style="background:'+et.cor+';" title="'+escHTML(et.nome)+'" onclick="alternarEtiquetas(event)">'+(etiquetasAbertas?escHTML(et.nome):'')+'</span>';}).join("");
  const sub=projetoSprintTxt(card);
  const pg=progressoTarefas(tarefasDe(card));
  const nCom=comentariosDe(card).length;
  const rs=card.responsaveis||[];
  const membros=rs.length?'<span class="card-membros">'+rs.slice(0,3).map(id=>avatarHTML(id,"card-membro")).join("")+(rs.length>3?'<span class="card-membro card-membro-mais">+'+(rs.length-3)+'</span>':'')+'</span>':"";
  const badges=prazoBadgeHTML(card)
    +(card.descricao?'<span class="bdg" title="Tem descrição">'+ic("desc")+'</span>':"")
    +(pg.total?'<span class="bdg'+(pg.feitas===pg.total?' bdg-ok':'')+'" title="Subtarefas concluídas">'+ic("check")+pg.feitas+"/"+pg.total+'</span>':"")
    +(nCom?'<span class="bdg" title="Comentários">'+ic("comment")+nCom+'</span>':"")
    +(card.estimativa?'<span class="bdg" title="Estimativa">'+ic("hourglass")+card.estimativa+'h</span>':"")
    +(card.link?'<span class="bdg" title="Tem link">'+ic("link")+'</span>':"")
    +membros;
  const titulo='<div class="card-titulo'+(ok?' ok':'')+'">'+(ok?'<span class="card-ok">'+ic("check")+'</span>':'')+escHTML(card.titulo)+'</div>';
  return '<div class="card'+(ok?' concluido':'')+'" id="card-'+card.id+'" draggable="true" ondragstart="onDragStart(event,\''+card.id+'\')" ondragend="onDragEnd(event,\''+card.id+'\')" onclick="abrirCard(\''+card.id+'\')" oncontextmenu="abrirMenuCard(event,\''+card.id+'\')">'
    +(card.capa?'<div class="card-capa" style="background:'+card.capa+';"></div>':'')
    +'<button class="card-lapis" title="Ações do card" aria-label="Ações do card" draggable="false" onclick="abrirMenuCard(event,\''+card.id+'\')">'+ic("edit")+'</button>'
    +'<div class="card-corpo">'+(etqs?'<div class="card-etqs">'+etqs+'</div>':'')+titulo
    +(sub?'<div class="card-sub">'+escHTML(sub)+'</div>':'')
    +(badges?'<div class="card-badges">'+badges+'</div>':'')+'</div></div>';
}

// ── QUADRO ──
function renderKanban(){
  viewMode="kanban";
  const porPrazo=agruparPor==="prazo";
  const filtrados=getFiltered();
  const lista=porPrazo?PRAZO_COLS:colunasOrdenadas();
  const colsHtml=lista.map(col=>{
    const doCol=porPrazo?filtrados.filter(c=>prazoGrupo(c)===col.id).sort(prazoOrdenar):filtrados.filter(c=>c.status===col.id);
    let dentro='<div class="drop-ind" id="ind-'+col.id+'-0"></div>';
    doCol.forEach((card,i)=>{dentro+=cardHTML(card)+'<div class="drop-ind" id="ind-'+col.id+'-'+(i+1)+'"></div>';});
    if(!doCol.length)dentro+='<div class="col-vazia">Solte aqui</div>';
    const arrastavel=!porPrazo;
    const cab='<div class="col-cab" id="col-hdr-'+col.id+'"'+(arrastavel?' draggable="true" ondragstart="onColDragStart(event,\''+col.id+'\')" ondragend="onColDragEnd(event,\''+col.id+'\')" ondragover="onColDragOver(event,\''+col.id+'\')" ondrop="onColDrop(event,\''+col.id+'\')"':'')+'>'
      +'<span class="col-ponto" style="background:'+col.cor+';"></span>'
      +'<div class="col-tit-box" id="col-tit-'+col.id+'"><span class="col-tit"'+(arrastavel?' ondblclick="renomearColuna(\''+col.id+'\')" title="Duplo clique para renomear"':'')+'>'+escHTML(col.label)+'</span></div>'
      +(col.concluida&&!porPrazo?'<span class="col-flag" title="Cards nesta coluna contam como concluídos">'+ic("check")+'</span>':'')
      +'<span class="col-cont">'+doCol.length+'</span>'
      +(arrastavel?'<button class="col-menu-btn" title="Opções da coluna" aria-label="Opções da coluna" onclick="abrirMenuColuna(event,\''+col.id+'\')">'+ic("settings")+'</button>':'')
      +'</div>';
    return '<div class="col">'+cab
      +'<div class="col-cards" id="col-cards-'+col.id+'" ondragover="onColDragOver(event,\''+col.id+'\')" ondrop="onColDrop(event,\''+col.id+'\')" ondragleave="onColDragLeave(event,\''+col.id+'\')">'+dentro+'</div>'
      +(!porPrazo?'<div class="col-pe" id="col-pe-'+col.id+'">'+addCardPeHTML(col.id)+'</div>':'')
      +'</div>';
  }).join("");
  const nArq=cards.filter(c=>c.arquivado).length;
  const extra='<div class="quadro-extra">'+(!porPrazo?'<button class="add-col" onclick="adicionarColuna()">'+ic("plus")+' Adicionar coluna</button>':'')
    +(nArq?'<button class="add-col add-col-sec" onclick="abrirArquivados()">'+ic("archive")+' Arquivados ('+nArq+')</button>':'')+'</div>';
  const app=document.getElementById("app");app.className="modo-quadro";
  app.innerHTML=headerHTML("quadro")+toolbarHTML()+'<div class="quadro"><div class="quadro-in">'+colsHtml+extra+'</div></div>';
  if(_addCol){const ta=document.getElementById("add-card-ta");if(ta)ta.focus();}
}

// ── COLUNAS ──
function renomearColuna(colId){
  const col=colunaPorId(colId);const box=document.getElementById("col-tit-"+colId);if(!col||!box)return;
  box.innerHTML='<input class="col-tit-in" id="col-tit-in" maxlength="40"/>';
  const inp=document.getElementById("col-tit-in");inp.value=col.label;inp.focus();inp.select();
  let feito=false;
  const salvar=async cancelar=>{
    if(feito)return;feito=true;
    const nome=inp.value.trim();
    if(!cancelar&&nome&&nome!==col.label){col.label=nome;try{await apiSalvarColunas();}catch(e){toast("Erro ao renomear: "+e.message,true);}}
    renderKanban();
  };
  inp.onkeydown=e=>{if(e.key==="Enter")salvar(false);if(e.key==="Escape")salvar(true);};
  inp.onblur=()=>salvar(false);
}
function adicionarColuna(){
  modalInput("Nova coluna","Nome da coluna...",nome=>{
    COLS.push({id:"c"+uid(),label:nome,cor:CORES_COLUNA[COLS.length%CORES_COLUNA.length],ordem:COLS.length,concluida:false});
    renderKanban();
    apiSalvarColunas().then(()=>toast("Coluna criada")).catch(e=>toast("Erro ao criar a coluna: "+e.message,true));
  });
}
function fecharMenuColuna(){const m=document.getElementById("col-menu");if(m)m.remove();}
function abrirMenuColuna(e,colId){
  e.stopPropagation();fecharMenuColuna();
  const col=colunaPorId(colId);if(!col)return;
  const vazia=!cards.some(c=>c.status===colId);
  const m=document.createElement("div");m.id="col-menu";m.className="pop pop-col";m.onclick=ev=>ev.stopPropagation();
  m.innerHTML='<div class="pop-h">'+escHTML(col.label)+'</div><div class="pop-fl">Cor</div><div class="pop-cores">'
    +CORES_COLUNA.map(c=>'<button class="pop-cor'+(c===col.cor?' sel':'')+'" style="background:'+c+';" onclick="corColuna(\''+colId+'\',\''+c+'\')"></button>').join("")+'</div>'
    +'<label class="pop-op"><input type="checkbox"'+(col.concluida?' checked':'')+' onchange="concluidaColuna(\''+colId+'\',this.checked)"/> Cards aqui contam como concluídos</label>'
    +'<div class="pop-acoes"><button class="btn btn-sm" onclick="fecharMenuColuna();renomearColuna(\''+colId+'\')">'+ic("edit")+' Renomear</button>'
    +(vazia?'<button class="btn btn-sm btn-perigo" onclick="excluirColuna(\''+colId+'\')">'+ic("trash")+' Excluir</button>':'<span class="pop-dica">Esvazie a coluna para excluir</span>')+'</div>';
  document.body.appendChild(m);
  const r=e.currentTarget.getBoundingClientRect();
  m.style.left=Math.max(8,Math.min(r.left-120,innerWidth-m.offsetWidth-8))+"px";m.style.top=(r.bottom+6)+"px";
  setTimeout(()=>document.addEventListener("click",function h(){fecharMenuColuna();document.removeEventListener("click",h);}),10);
}
async function corColuna(colId,cor){const col=colunaPorId(colId);if(!col)return;col.cor=cor;fecharMenuColuna();renderKanban();try{await apiSalvarColunas();}catch(e){toast("Erro ao salvar a cor: "+e.message,true);}}
async function concluidaColuna(colId,marcar){
  const col=colunaPorId(colId);if(!col)return;
  if(!marcar&&COLS.filter(c=>c.concluida).length<=1){toast("Pelo menos uma coluna precisa contar como concluída",true);renderKanban();fecharMenuColuna();return;}
  col.concluida=marcar;fecharMenuColuna();renderKanban();
  try{await apiSalvarColunas();}catch(e){toast("Erro ao salvar: "+e.message,true);}
}
function excluirColuna(colId){
  fecharMenuColuna();
  const col=colunaPorId(colId);if(!col)return;
  if(cards.some(c=>c.status===colId)){toast("A coluna precisa estar vazia (inclusive de arquivados)",true);return;}
  if(COLS.length<=1){toast("O quadro precisa de pelo menos uma coluna",true);return;}
  modalConfirm('Excluir a coluna "'+col.label+'"?',async()=>{
    COLS=COLS.filter(c=>c.id!==colId);colunasOrdenadas().forEach((c,i)=>{c.ordem=i;});
    renderKanban();
    try{const r=await apiSalvarColunas();COLS=r.valor;renderKanban();toast("Coluna excluída");}catch(e){toast("Erro ao excluir: "+e.message,true);}
  });
}

// ── NOVO CARD ──
function _novoCardBase(colId,titulo){
  return {id:uid(),titulo,descricao:"",status:colId,ordem:cards.filter(c=>c.status===colId).length,
    projeto_id:filtros.projeto||null,sprint_id:filtros.sprint||null,
    responsaveis:[eu.id],etiquetas:filtros.etiqueta?[filtros.etiqueta]:[],
    data_inicio:null,data_fim:null,estimativa:null,link:null,capa:null,arquivado:false};
}
// "+ Adicionar um card" no pe da coluna: o card nasce com os filtros ativos de projeto, sprint e etiqueta
let _addCol=null;
function addCardPeHTML(colId){
  if(_addCol===colId)return '<textarea id="add-card-ta" class="add-card-ta" rows="2" placeholder="Título do card..." onkeydown="addCardKd(event,\''+colId+'\')"></textarea><div class="add-card-acoes"><button class="btn btn-primario btn-sm" onclick="addCardSalvar(\''+colId+'\')">Adicionar card</button><button class="btn-x" title="Cancelar" aria-label="Cancelar" onclick="addCardFechar()">'+ic("close")+'</button></div>';
  return '<button class="add-card" onclick="addCardAbrir(\''+colId+'\')">'+ic("plus")+' Adicionar um card</button>';
}
function _addCardRedesenharPes(){COLS.forEach(c=>{const el=document.getElementById("col-pe-"+c.id);if(el)el.innerHTML=addCardPeHTML(c.id);});}
function addCardAbrir(colId){_addCol=colId;_addCardRedesenharPes();const ta=document.getElementById("add-card-ta");if(ta)ta.focus();const cc=document.getElementById("col-cards-"+colId);if(cc)cc.scrollTop=cc.scrollHeight;}
function addCardFechar(){_addCol=null;_addCardRedesenharPes();}
function addCardKd(e,colId){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();addCardSalvar(colId);}else if(e.key==="Escape"){e.preventDefault();addCardFechar();}}
async function addCardSalvar(colId){
  const ta=document.getElementById("add-card-ta");const titulo=(ta?ta.value:"").trim();
  if(!titulo){if(ta)ta.focus();return;}
  const card=_novoCardBase(colId,titulo);
  cards.push(card);renderKanban();
  const cc=document.getElementById("col-cards-"+colId);if(cc)cc.scrollTop=cc.scrollHeight;
  try{await apiSalvarCard(card);}
  catch(e){cards=cards.filter(c=>c!==card);renderKanban();toast("O card não foi gravado: "+e.message,true);}
}
// Botao "Novo card" da barra: cria na primeira coluna e abre o card para completar
function novoCard(){
  modalInput("Novo card","Título do card...",async titulo=>{
    const colId=filtros.status||(colunasOrdenadas()[0]||{}).id;
    const card=_novoCardBase(colId,titulo);
    try{await apiSalvarCard(card);renderView();abrirCard(card.id);}
    catch(e){toast("O card não foi gravado: "+e.message,true);}
  });
}

// ── MENU DE ACOES DO CARD (lapis ou clique direito) ──
let _qaCard=null;
const QA_ITENS=[
  ["open","Abrir card","qaAbrir()"],["tag","Etiquetas","qaSub(event,'etq')"],["user","Responsáveis","qaSub(event,'resp')"],
  ["folder","Projeto e sprint","qaSub(event,'proj')"],["palette","Capa","qaSub(event,'capa')"],["clock","Datas","qaSub(event,'datas')"],
  ["move","Mover","qaSub(event,'mover')"],["copy","Copiar card","qaSub(event,'copiar')"],["link","Copiar link","qaLink()"],["archive","Arquivar","qaArquivar()"]
];
function qaCard(){return cards.find(c=>c.id===_qaCard);}
function abrirMenuCard(e,cid){
  e.preventDefault();e.stopPropagation();fecharMenuCard();
  const el=document.getElementById("card-"+cid);if(!el)return;
  _qaCard=cid;
  const r=el.getBoundingClientRect();
  const camada=document.createElement("div");camada.id="qa";camada.className="qa";
  camada.onclick=ev=>{if(ev.target===camada)fecharMenuCard();};
  camada.oncontextmenu=ev=>{ev.preventDefault();if(ev.target===camada)fecharMenuCard();};
  camada.innerHTML='<div class="qa-foco" style="left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px;"></div>'
    +'<div class="qa-menu" id="qa-menu">'+QA_ITENS.map(it=>'<button class="qa-item" onclick="'+it[2]+'">'+ic(it[0])+it[1]+'</button>').join("")+'</div>'
    +'<div class="pop qa-sub" id="qa-sub" onclick="event.stopPropagation()"></div>';
  document.body.appendChild(camada);
  const m=document.getElementById("qa-menu");
  let left=r.right+8;if(left+m.offsetWidth>innerWidth-8)left=Math.max(8,r.left-m.offsetWidth-8);
  let top=Math.min(r.top,innerHeight-m.offsetHeight-8);if(top<8)top=8;
  m.style.left=left+"px";m.style.top=top+"px";
}
function fecharMenuCard(){const l=document.getElementById("qa");if(l)l.remove();_qaCard=null;}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.getElementById("qa"))fecharMenuCard();});
function qaAbrir(){const cid=_qaCard;fecharMenuCard();abrirCard(cid);}
function qaSub(e,tipo){
  e.stopPropagation();
  const card=qaCard();if(!card)return;
  const sub=document.getElementById("qa-sub"),btn=e.currentTarget;
  sub.innerHTML=popConteudoHTML(tipo,card,"qa");
  sub.classList.add("on");
  const m=document.getElementById("qa-menu").getBoundingClientRect(),b=btn.getBoundingClientRect();
  let left=m.right+8;if(left+sub.offsetWidth>innerWidth-8)left=Math.max(8,m.left-sub.offsetWidth-8);
  let top=Math.min(b.top,innerHeight-sub.offsetHeight-8);if(top<8)top=8;
  sub.style.left=left+"px";sub.style.top=top+"px";
  if(tipo==="copiar"){const f=document.getElementById("qa-cp-tit");if(f){f.focus();f.select();}}
}
// Conteudo dos popovers, compartilhado entre o menu do card ("qa") e o modal ("mt")
function popConteudoHTML(tipo,card,origem){
  const fn=origem==="qa"?"qa":"mt";
  if(tipo==="etq"){
    return '<div class="pop-h">Etiquetas</div>'+(ETQS.length?ETQS.map(e=>'<label class="pop-op"><input type="checkbox"'+((card.etiquetas||[]).includes(e.id)?' checked':'')+' onchange="'+fn+'AlternarEtq(\''+e.id+'\')"/><span class="pop-chip" style="background:'+e.cor+';">'+escHTML(e.nome)+'</span></label>').join(""):'<div class="pop-vazio">Nenhuma etiqueta cadastrada</div>')
      +'<a class="pop-link" href="#/etiquetas" onclick="fecharMenuCard();fecharCard()">Gerenciar etiquetas</a>';
  }
  if(tipo==="resp"){
    const rs=card.responsaveis||[];
    return '<div class="pop-h">Responsáveis</div>'+usuarios.filter(u=>u.ativo||rs.includes(u.id)).map(u=>{const on=rs.includes(u.id);return '<label class="pop-li'+(on?' sel':'')+'"><input type="checkbox"'+(on?' checked':'')+' onchange="'+fn+'AlternarResp(\''+u.id+'\',this)"/>'+avatarHTML(u.id,"pop-av")+escHTML(u.nome)+'</label>';}).join("");
  }
  if(tipo==="proj"){
    const sOpts=card.projeto_id?sprintsDoProjeto(card.projeto_id):[];
    return '<div class="pop-h">Projeto e sprint</div><div class="pop-fl">Projeto</div><select class="pop-in" id="'+fn+'-proj" onchange="popProjetoMudou(\''+fn+'\')"><option value="">Sem projeto</option>'
      +projetos.filter(p=>!p.arquivado||p.id===card.projeto_id).map(p=>'<option value="'+p.id+'"'+(p.id===card.projeto_id?' selected':'')+'>'+escHTML(p.nome)+'</option>').join("")+'</select>'
      +'<div class="pop-fl">Sprint</div><select class="pop-in" id="'+fn+'-sprint"'+(card.projeto_id?'':' disabled')+'><option value="">Sem sprint</option>'
      +sOpts.map(s=>'<option value="'+s.id+'"'+(s.id===card.sprint_id?' selected':'')+'>'+escHTML(s.nome)+(s.status==="encerrada"?" (encerrada)":"")+'</option>').join("")+'</select>'
      +'<div class="pop-acoes"><button class="btn btn-primario btn-sm" onclick="'+fn+'SalvarProjeto()">Salvar</button></div>';
  }
  if(tipo==="capa"){
    return '<div class="pop-h">Capa</div><div class="pop-cores">'+CORES.map(c=>'<button class="pop-cor'+(card.capa===c?' sel':'')+'" style="background:'+c+';" onclick="'+fn+'Capa(\''+c+'\')"></button>').join("")+'</div><button class="btn btn-sm" onclick="'+fn+'Capa(null)">Remover capa</button>';
  }
  if(tipo==="datas"){
    return '<div class="pop-h">Datas</div><div class="pop-fl">Início</div><input type="date" class="pop-in" id="'+fn+'-ini" value="'+(card.data_inicio||"")+'"/><div class="pop-fl">Entrega</div><input type="date" class="pop-in" id="'+fn+'-fim" value="'+(card.data_fim||"")+'"/>'
      +'<div class="pop-acoes"><button class="btn btn-primario btn-sm" onclick="'+fn+'Datas(false)">Salvar</button><button class="btn btn-sm" onclick="'+fn+'Datas(true)">Remover</button></div>';
  }
  if(tipo==="mover"){
    return '<div class="pop-h">Mover para</div>'+colunasOrdenadas().map(c=>'<div class="pop-li'+(card.status===c.id?' sel':'')+'" onclick="qaMover(\''+c.id+'\')"><span class="pop-ponto" style="background:'+c.cor+';"></span>'+escHTML(c.label)+(card.status===c.id?' <small>(atual)</small>':'')+'</div>').join("");
  }
  if(tipo==="copiar"){
    const nSub=tarefasDe(card).length;
    return '<div class="pop-h">Copiar card</div><div class="pop-fl">Título</div><textarea class="pop-in pop-ta" id="qa-cp-tit" rows="2">'+escHTML(card.titulo)+'</textarea>'
      +'<label class="pop-op"><input type="checkbox" id="qa-cp-sub"'+(nSub?' checked':' disabled')+'/> Copiar subtarefas ('+nSub+')</label>'
      +'<div class="pop-dica">Copia título, descrição, projeto, sprint, responsáveis, datas, estimativa, link, etiquetas e capa. Comentários não são copiados.</div>'
      +'<div class="pop-fl">Coluna</div><select class="pop-in" id="qa-cp-col">'+colunasOrdenadas().map(c=>'<option value="'+c.id+'"'+(card.status===c.id?' selected':'')+'>'+escHTML(c.label)+'</option>').join("")+'</select>'
      +'<div class="pop-acoes"><button class="btn btn-primario btn-sm" onclick="qaCopiar()">Criar card</button></div>';
  }
  return "";
}
function popProjetoMudou(fn){
  const p=document.getElementById(fn+"-proj").value,s=document.getElementById(fn+"-sprint");
  s.disabled=!p;
  s.innerHTML='<option value="">Sem sprint</option>'+(p?sprintsDoProjeto(p).map(x=>'<option value="'+x.id+'">'+escHTML(x.nome)+'</option>').join(""):"");
  const ativa=p&&sprintsDoProjeto(p).find(x=>x.status==="ativa");if(ativa)s.value=ativa.id;
}
async function qaSalvar(card,fechar,msg){
  if(fechar)fecharMenuCard();
  if(document.querySelector("#app.modo-quadro"))renderKanban();
  try{await apiSalvarCard(card);if(msg)toast(msg);}catch(e){toast("Erro ao salvar: "+e.message,true);}
}
function qaAlternarEtq(id){const c=qaCard();if(!c)return;const l=c.etiquetas||(c.etiquetas=[]);const i=l.indexOf(id);if(i>=0)l.splice(i,1);else l.push(id);qaSalvar(c,false);}
function qaAlternarResp(uidUsuario,el){const c=qaCard();if(!c)return;const l=c.responsaveis||(c.responsaveis=[]);const i=l.indexOf(uidUsuario);if(i>=0)l.splice(i,1);else l.push(uidUsuario);const li=el&&el.closest(".pop-li");if(li)li.classList.toggle("sel",l.includes(uidUsuario));qaSalvar(c,false);}
function qaSalvarProjeto(){const c=qaCard();if(!c)return;c.projeto_id=document.getElementById("qa-proj").value||null;c.sprint_id=c.projeto_id?(document.getElementById("qa-sprint").value||null):null;qaSalvar(c,true,"Projeto atualizado");}
function qaCapa(cor){const c=qaCard();if(!c)return;c.capa=cor||null;qaSalvar(c,true);}
function qaDatas(remover){const c=qaCard();if(!c)return;c.data_inicio=remover?null:(document.getElementById("qa-ini").value||null);c.data_fim=remover?null:(document.getElementById("qa-fim").value||null);qaSalvar(c,true,"Datas salvas");}
function qaMover(colId){const c=qaCard();if(!c)return;if(c.status===colId){fecharMenuCard();return;}c.ordem=cards.filter(x=>x.status===colId&&x.id!==c.id).length;c.status=colId;qaSalvar(c,true,"Movido para "+((colunaPorId(colId)||{}).label||"outra coluna"));}
async function qaCopiar(){
  const orig=qaCard();if(!orig)return;
  const titulo=(document.getElementById("qa-cp-tit").value||"").trim();if(!titulo){toast("Informe o título",true);return;}
  const comSub=document.getElementById("qa-cp-sub").checked;
  const colId=document.getElementById("qa-cp-col").value||orig.status;
  fecharMenuCard();
  const novo=JSON.parse(JSON.stringify(orig));
  ["criado_em","atualizado_em","criado_por","arquivado_em","ordem_prazo"].forEach(k=>delete novo[k]);
  Object.assign(novo,{id:uid(),titulo,status:colId,arquivado:false,ordem:cards.filter(c=>c.status===colId).length});
  try{
    await apiSalvarCard(novo);
    if(comSub){
      // subtarefas copiadas voltam para "A fazer"
      for(const t of tarefasDe(orig))await apiSalvarTarefa({id:uid(),card_id:novo.id,texto:t.texto,responsaveis:t.responsaveis,data_inicio:t.data_inicio,data_fim:t.data_fim,status:"a_fazer",ordem:t.ordem});
    }
    renderView();toast("Card copiado");
  }catch(e){renderView();toast("Erro ao copiar: "+e.message,true);}
}
function linkDoCard(cid){return location.origin+location.pathname+"#/card/"+encodeURIComponent(cid);}
function copiarTexto(txt,msgOk){
  const plano=()=>{const ta=document.createElement("textarea");ta.value=txt;ta.style.cssText="position:fixed;opacity:0;";document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand("copy");}catch(_){}ta.remove();toast(ok?msgOk:"Não foi possível copiar",!ok);};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(()=>toast(msgOk),plano);else plano();
}
function qaLink(){const url=linkDoCard(_qaCard);fecharMenuCard();copiarTexto(url,"Link copiado");}
function qaArquivar(){const cid=_qaCard;fecharMenuCard();arquivarCard(cid);}

// ── ARQUIVADOS ──
async function arquivarCard(cid){
  const card=cards.find(c=>c.id===cid);if(!card)return;
  card.arquivado=true;card.arquivado_em=new Date().toISOString();
  renderView();
  try{await apiSalvarCard(card);toast('Card arquivado. Ele fica em "Arquivados", no fim do quadro.');}
  catch(e){card.arquivado=false;renderView();toast("Erro ao arquivar: "+e.message,true);}
}
function abrirArquivados(){
  const lista=cards.filter(c=>c.arquivado).sort((a,b)=>String(b.arquivado_em||"").localeCompare(String(a.arquivado_em||"")));
  const mc=document.getElementById("modal");
  if(!lista.length){mc.innerHTML="";renderView();return;}
  const linhas=lista.map(c=>{
    const sub=[projetoSprintTxt(c),c.arquivado_em?"Arquivado em "+fmtData(c.arquivado_em):""].filter(Boolean).join(" · ");
    return '<div class="arq-linha" id="arq-'+c.id+'"><span class="arq-capa" style="background:'+(c.capa||"var(--tk-borda2)")+';"></span><div class="arq-c"><div class="arq-t">'+escHTML(c.titulo)+'</div>'+(sub?'<div class="arq-s">'+escHTML(sub)+'</div>':'')+'</div>'
      +'<div class="arq-acoes"><button class="btn btn-sm" onclick="restaurarCard(\''+c.id+'\')">'+ic("restore")+' Restaurar</button><button class="btn btn-sm btn-perigo" title="Excluir de vez" aria-label="Excluir de vez" onclick="arqConfirmar(\''+c.id+'\')">'+ic("trash")+'</button></div></div>';
  }).join("");
  mc.innerHTML='<div class="overlay" onclick="if(event.target===this)this.parentNode.innerHTML=\'\'"><div class="caixa arq-caixa"><div class="arq-h"><h3>'+ic("archive")+' Cards arquivados <span>'+lista.length+'</span></h3><button class="btn-x" aria-label="Fechar" onclick="document.getElementById(\'modal\').innerHTML=\'\'">'+ic("close")+'</button></div><div class="arq-lista">'+linhas+'</div></div></div>';
}
function arqConfirmar(cid){
  const a=document.querySelector("#arq-"+cid+" .arq-acoes");if(!a)return;
  a.innerHTML='<span class="arq-conf">Excluir de vez?</span><button class="btn btn-sm btn-perigo" onclick="excluirArquivado(\''+cid+'\')">Sim</button><button class="btn btn-sm" onclick="abrirArquivados()">Não</button>';
}
async function restaurarCard(cid){
  const card=cards.find(c=>c.id===cid);if(!card)return;
  card.arquivado=false;card.arquivado_em=null;card.ordem=cards.filter(c=>c.status===card.status&&!c.arquivado&&c.id!==cid).length;
  abrirArquivados();renderView();
  try{await apiSalvarCard(card);toast("Card restaurado");}catch(e){toast("Erro ao restaurar: "+e.message,true);}
}
async function excluirArquivado(cid){
  try{await apiExcluirCard(cid);abrirArquivados();renderView();toast("Card excluído");}
  catch(e){toast("Erro ao excluir: "+e.message,true);}
}

// ── LISTA ──
function renderLista(){
  viewMode="lista";
  const filtrados=getFiltered();
  const linhas=!filtrados.length?'<tr><td colspan="8" class="lista-vazia">Nenhum card com estes filtros</td></tr>':filtrados.map(card=>{
    const col=colunaPorId(card.status)||{label:"-",cor:"#94a3b8"};
    const pg=progressoTarefas(tarefasDe(card));
    const prazo=card.data_fim?'<span class="'+(cardVencido(card)?'txt-atraso':'')+'">'+fmtData(card.data_fim)+'</span>':'-';
    return '<tr onclick="abrirCard(\''+card.id+'\')">'
      +'<td class="lista-tit">'+(card.capa?'<span class="lista-capa" style="background:'+card.capa+';"></span>':'')+escHTML(card.titulo)+'</td>'
      +'<td><span class="pill"><i style="background:'+col.cor+';"></i>'+escHTML(col.label)+'</span></td>'
      +'<td>'+(escHTML(projetoSprintTxt(card))||"-")+'</td>'
      +'<td><span class="lista-avs">'+((card.responsaveis||[]).map(id=>avatarHTML(id,"lista-av")).join("")||"-")+'</span></td>'
      +'<td><span class="lista-etqs">'+((card.etiquetas||[]).map(id=>etiquetaChipHTML(id,"chip chip-p")).join("")||"-")+'</span></td>'
      +'<td class="nw">'+prazo+'</td>'
      +'<td class="nw">'+(pg.total?pg.feitas+"/"+pg.total:"-")+'</td>'
      +'<td class="nw">'+(comentariosDe(card).length||"-")+'</td></tr>';
  }).join("");
  const app=document.getElementById("app");app.className="modo-pagina";
  app.innerHTML=headerHTML("lista")+toolbarHTML()+'<div class="pagina pagina-larga"><div class="tabela-box"><table class="tabela tabela-clicavel"><thead><tr>'
    +["Título","Status","Projeto / Sprint","Responsáveis","Etiquetas","Entrega","Subtarefas","Coment."].map(h=>'<th>'+h+'</th>').join("")
    +'</tr></thead><tbody>'+linhas+'</tbody></table></div></div>';
}

// ── INCLINACAO 3D DO CARD SEGUINDO O MOUSE ──
(function(){
  const MAX=6;let atual=null;
  const reduz=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function solta(el){if(!el)return;el.classList.remove("inclinando");el.style.transform="";}
  document.addEventListener("mousemove",e=>{
    if(reduz)return;
    const el=e.target.closest?e.target.closest("#app.modo-quadro .card"):null;
    if(el!==atual){solta(atual);atual=el;}
    if(!el||dragCardId)return solta(el);
    const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    el.classList.add("inclinando");
    el.style.transform="perspective(700px) rotateX("+(-y*MAX).toFixed(2)+"deg) rotateY("+(x*MAX).toFixed(2)+"deg) translateY(-2px)";
  });
  document.addEventListener("dragstart",()=>{solta(atual);atual=null;},true);
})();
