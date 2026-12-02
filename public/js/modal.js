// ── MODAL DO CARD ──
// Capa com status, titulo editavel, botoes de acao, responsaveis/etiquetas/datas/projeto,
// detalhes (estimativa e link), descricao e comentarios. Subtarefas ficam na coluna da direita (tarefas.js).

function cardAberto(){return cards.find(c=>c.id===modalCardId);}

function abrirCard(id){
  const card=cards.find(c=>c.id===id);
  if(!card){toast("Card não encontrado",true);return;}
  modalCardId=id;_editando=null;_cmtEditando=null;_mtPop=null;_novaTarefa=false;_tarefaAberta=null;
  rotaCard(id);
  renderModal();
  const ov=document.querySelector("#modal .overlay");if(ov)ov.classList.add("entrando");
}
function fecharCard(){
  if(!modalCardId)return;
  modalCardId=null;_mtPop=null;_editando=null;
  rotaFecharCard();
  const mc=document.getElementById("modal"),ov=mc.querySelector(".overlay");
  renderView();
  if(ov&&!ov.classList.contains("saindo")){ov.classList.remove("entrando");ov.classList.add("saindo");setTimeout(()=>{if(ov.parentNode===mc)mc.innerHTML="";},170);}
  else mc.innerHTML="";
}
document.addEventListener("keydown",e=>{
  if(e.key!=="Escape"||!modalCardId||e.defaultPrevented)return; // campos em edicao tratam o proprio Esc
  if(document.querySelector("#dialogo .overlay"))return;      // o dialogo por cima fecha primeiro
  if(_mtPop){mtPopFechar();return;}
  if(_editando||_cmtEditando)return;                           // Esc cancela a edicao (tratado no campo)
  fecharCard();
});

// Campo em edicao no modal: "titulo" | "descricao" | "estimativa" | "link"
let _editando=null,_cmtEditando=null;

function renderModal(){
  const card=cardAberto();if(!card){document.getElementById("modal").innerHTML="";return;}
  const id=card.id;
  const col=colunaPorId(card.status)||{label:"-",cor:"#94a3b8"};
  const ok=cardConcluido(card);

  // Capa: status a esquerda, acoes a direita
  const opStatus=colunasOrdenadas().map(c=>'<option value="'+c.id+'"'+(c.id===card.status?' selected':'')+'>'+escHTML(c.label)+'</option>').join("");
  const capa='<div class="mt-capa" style="background:'+(card.capa||"var(--tk-capa)")+';">'
    +'<label class="mt-status"><span class="mt-status-ponto" style="background:'+col.cor+';"></span>'+escHTML(col.label)+ic("chevdown")+'<select aria-label="Status" onchange="mtStatus(this.value)">'+opStatus+'</select></label>'
    +'<div class="mt-capa-acoes"><button class="mt-ib" title="Capa" aria-label="Capa" data-pop="capa" onclick="mtPop(event,\'capa\')">'+ic("palette")+'</button>'
    +'<button class="mt-ib" title="Copiar link" aria-label="Copiar link" onclick="copiarTexto(linkDoCard(\''+id+'\'),\'Link copiado\')">'+ic("link")+'</button>'
    +'<button class="mt-ib" title="Arquivar" aria-label="Arquivar" onclick="mtArquivar()">'+ic("archive")+'</button>'
    +'<button class="mt-ib mt-ib-perigo" title="Excluir card" aria-label="Excluir card" onclick="mtExcluir()">'+ic("trash")+'</button>'
    +'<button class="mt-ib" title="Fechar (Esc)" aria-label="Fechar" onclick="fecharCard()">'+ic("close")+'</button></div></div>';

  // Titulo com circulo de concluir
  const circ='<button class="mt-circ'+(ok?' ok':'')+'" title="'+(ok?'Reabrir card':'Marcar como concluído')+'" onclick="mtAlternarConcluido()">'+ic("check")+'</button>';
  const titulo=_editando==="titulo"
    ?'<textarea class="mt-titulo-in" id="mt-titulo-in" rows="2" onkeydown="mtTituloKd(event)" onblur="mtTituloSalvar()">'+escHTML(card.titulo)+'</textarea>'
    :'<h2 class="mt-titulo'+(ok?' ok':'')+'" onclick="mtEditar(\'titulo\')" title="Clique para editar">'+escHTML(card.titulo)+'</h2>';

  const acoes='<div class="mt-acoes">'
    +'<button class="mt-ab" data-pop="etq" onclick="mtPop(event,\'etq\')">'+ic("tag")+'Etiquetas</button>'
    +'<button class="mt-ab" onclick="abrirNovaTarefa()">'+ic("check")+'Subtarefa</button>'
    +'<button class="mt-ab" data-pop="resp" onclick="mtPop(event,\'resp\')">'+ic("user")+'Responsáveis</button>'
    +'<button class="mt-ab" data-pop="datas" onclick="mtPop(event,\'datas\')">'+ic("clock")+'Datas</button>'
    +'<button class="mt-ab" data-pop="proj" onclick="mtPop(event,\'proj\')">'+ic("folder")+'Projeto e sprint</button></div>';

  // Responsaveis, etiquetas, datas, projeto/sprint
  const mais=p=>'<button class="mt-mais" title="Alterar" aria-label="Alterar" data-pop="'+p+'" onclick="mtPop(event,\''+p+'\')">'+ic("plus")+'</button>';
  const selo=ok?'<span class="mt-selo ok">Concluído</span>':(cardVencido(card)?'<span class="mt-selo atraso">Atrasado</span>':(card.data_fim===hojeStr()?'<span class="mt-selo hoje">Entrega hoje</span>':''));
  const dtTxt=card.data_inicio&&card.data_fim?fmtDataCurta(card.data_inicio)+" a "+fmtDataCurta(card.data_fim):(card.data_fim?fmtDataCurta(card.data_fim):(card.data_inicio?"Começou: "+fmtDataCurta(card.data_inicio):"Sem datas"));
  const proj=projetoPorId(card.projeto_id),spr=sprintPorId(card.sprint_id);
  const meta='<div class="mt-meta">'
    +'<div><div class="mt-meta-l">Responsáveis</div><div class="mt-meta-v">'+(card.responsaveis||[]).map(u=>avatarHTML(u,"mt-av")).join("")+mais("resp")+'</div></div>'
    +'<div><div class="mt-meta-l">Etiquetas</div><div class="mt-meta-v">'+(card.etiquetas||[]).map(e=>etiquetaChipHTML(e,"chip")).join("")+mais("etq")+'</div></div>'
    +'<div><div class="mt-meta-l">Datas</div><button class="mt-datas" data-pop="datas" onclick="mtPop(event,\'datas\')">'+escHTML(dtTxt)+selo+ic("chevdown")+'</button></div>'
    +'<div><div class="mt-meta-l">Projeto / Sprint</div><button class="mt-datas" data-pop="proj" onclick="mtPop(event,\'proj\')">'
      +(proj?'<span class="mt-ponto" style="background:'+proj.cor+';"></span>'+escHTML(proj.nome)+(spr?' / '+escHTML(spr.nome):''):'Sem projeto')+ic("chevdown")+'</button></div>'
    +'</div>';

  // Detalhes editaveis
  const linkSeguro=card.link&&/^https?:\/\//i.test(card.link);
  const detalhes='<div class="mt-sec"><div class="mt-sec-h">'+ic("settings")+'<h3>Detalhes</h3></div><div class="mt-grade">'
    +celulaHTML("estimativa","Estimativa (horas)",card.estimativa?card.estimativa+"h":"-",'<input type="number" min="0" step="0.5" class="mt-in" id="mt-ed-estimativa" value="'+(card.estimativa==null?"":card.estimativa)+'" onkeydown="mtCelulaKd(event,\'estimativa\')" onblur="mtCelulaSalvar(\'estimativa\')"/>')
    +celulaHTML("link","Link (PR, issue, documento)",card.link?(linkSeguro?'<a href="'+escHTML(card.link)+'" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">'+escHTML(trunc(card.link,48))+'</a>':escHTML(trunc(card.link,48))):"-",'<input type="url" class="mt-in" id="mt-ed-link" placeholder="https://..." value="'+escHTML(card.link||"")+'" onkeydown="mtCelulaKd(event,\'link\')" onblur="mtCelulaSalvar(\'link\')"/>')
    +'</div></div>';

  // Descricao
  const desc='<div class="mt-sec"><div class="mt-sec-h">'+ic("desc")+'<h3>Descrição</h3>'+(card.descricao&&_editando!=="descricao"?'<button class="btn btn-sm" onclick="mtEditar(\'descricao\')">Editar</button>':'')+'</div>'
    +(_editando==="descricao"
      ?'<textarea class="mt-ta" id="mt-desc-in" rows="6" placeholder="Contexto, critérios de aceite, passos... (Ctrl+Enter salva, Esc cancela)" onkeydown="mtDescKd(event)">'+escHTML(card.descricao||"")+'</textarea><div class="mt-linha-btn"><button class="btn btn-primario btn-sm" onclick="mtDescSalvar()">Salvar</button><button class="btn btn-sm btn-txt" onclick="mtCancelarEdicao()">Cancelar</button></div>'
      :'<div class="mt-desc'+(card.descricao?'':' vazia')+'" onclick="mtEditar(\'descricao\')">'+(card.descricao?escHTML(card.descricao):'Adicione uma descrição mais detalhada...')+'</div>')
    +'</div>';

  // Comentarios (mais recentes primeiro)
  const cmts=comentariosDe(card).slice().reverse();
  const lista=!cmts.length?'<div class="mt-vazio">Nenhum comentário ainda</div>':cmts.map(c=>{
    const dt=new Date(c.criado_em).toLocaleString("pt-BR",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});
    const meu=c.usuario_id===eu.id,podeExcluir=meu||eu.admin;
    const corpo=_cmtEditando===c.id
      ?'<textarea class="mt-ta" id="mt-cmt-ed" rows="2" onkeydown="if(event.key===\'Escape\'){event.preventDefault();mtCmtCancelar();}if(event.key===\'Enter\'&&event.ctrlKey){event.preventDefault();mtCmtSalvarEdicao(\''+c.id+'\');}">'+escHTML(c.texto)+'</textarea><div class="mt-linha-btn"><button class="btn btn-primario btn-sm" onclick="mtCmtSalvarEdicao(\''+c.id+'\')">Salvar</button><button class="btn btn-sm btn-txt" onclick="mtCmtCancelar()">Cancelar</button></div>'
      :'<div class="mt-cm-t">'+escHTML(c.texto)+'</div>'+(meu||podeExcluir?'<div class="mt-cm-a">'+(meu?'<button class="lnk" onclick="mtCmtEditar(\''+c.id+'\')">Editar</button>':'')+(meu&&podeExcluir?' · ':'')+(podeExcluir?'<button class="lnk" onclick="mtCmtExcluir(\''+c.id+'\')">Excluir</button>':'')+'</div>':'');
    return '<div class="mt-cm">'+avatarHTML(c.usuario_id,"mt-av")+'<div class="mt-cm-c"><div class="mt-cm-h"><b>'+escHTML(nomeDe(c.usuario_id))+'</b><small>'+dt+(c.editado_em?' (editado)':'')+'</small></div>'+corpo+'</div></div>';
  }).join("");
  const novoCmt='<div class="mt-cm-novo">'+avatarHTML(eu.id,"mt-av")+'<div class="mt-cm-c"><textarea id="mt-cmt-novo" class="mt-ta" rows="2" placeholder="Escrever um comentário... (Ctrl+Enter envia)" onkeydown="if(event.key===\'Enter\'&&event.ctrlKey){event.preventDefault();mtComentar();}"></textarea><div class="mt-linha-btn"><button class="btn btn-primario btn-sm" onclick="mtComentar()">Comentar</button></div></div></div>';
  const comentarios='<div class="mt-sec"><div class="mt-sec-h">'+ic("comment")+'<h3>Comentários <span class="mt-cont">'+cmts.length+'</span></h3></div>'+novoCmt+'<div class="mt-cm-lista">'+lista+'</div></div>';

  const criador=card.criado_por?'<div class="mt-rodape">Criado por '+escHTML(nomeDe(card.criado_por))+(card.criado_em?' em '+fmtData(card.criado_em):'')+'</div>':'';

  document.getElementById("modal").innerHTML='<div class="overlay" onclick="if(event.target===this)fecharCard()"><div class="mt" role="dialog" aria-modal="true" aria-label="'+escHTML(card.titulo)+'">'
    +capa
    +'<div class="mt-corpo"><div class="mt-main">'
    +'<div class="mt-tit-linha">'+circ+'<div class="mt-tit">'+titulo+'</div></div>'
    +'<div class="mt-recuo">'+acoes+meta+detalhes+desc+comentarios+criador+'</div></div>'
    +'<div class="mt-lado" id="mt-lado">'+tarefasHTML(card)+'</div>'
    +'</div></div></div>';

  if(_editando==="titulo"){const t=document.getElementById("mt-titulo-in");t.focus();t.select();}
  if(_editando==="descricao"){const t=document.getElementById("mt-desc-in");t.focus();}
  if(_editando==="estimativa"||_editando==="link"){const t=document.getElementById("mt-ed-"+_editando);if(t){t.focus();t.select&&t.select();}}
  if(_cmtEditando){const t=document.getElementById("mt-cmt-ed");if(t)t.focus();}
  if(_mtPop)_mtPopDesenhar();
}
function celulaHTML(campo,rotulo,valorHTML,editorHTML){
  const ed=_editando===campo;
  return '<div class="mt-cel'+(ed?' aberta':'')+'"'+(ed?'':' onclick="mtEditar(\''+campo+'\')"')+'><div class="mt-cel-l">'+rotulo+'</div><div class="mt-cel-v">'+(ed?editorHTML:valorHTML)+'</div></div>';
}

// ── GRAVACAO ──
async function mtGravar(card,msg){
  try{await apiSalvarCard(card);if(msg)toast(msg);}
  catch(e){toast("Erro ao salvar: "+e.message,true);}
  if(modalCardId===card.id)renderModal();
}
function mtEditar(campo){_editando=campo;_cmtEditando=null;renderModal();}
function mtCancelarEdicao(){_editando=null;renderModal();}
function mtStatus(colId){const c=cardAberto();if(!c)return;c.status=colId;c.ordem=cards.filter(x=>x.status===colId&&x.id!==c.id).length;renderModal();mtGravar(c,"Status atualizado");}
function mtAlternarConcluido(){const c=cardAberto();if(!c)return;c.status=cardConcluido(c)?colAndamentoId():colConcluidaId();renderModal();mtGravar(c,cardConcluido(c)?"Card concluído":"Card reaberto");}
function mtTituloKd(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();e.target.blur();}if(e.key==="Escape"){e.preventDefault();_editando=null;renderModal();}}
function mtTituloSalvar(){
  if(_editando!=="titulo")return;
  const el=document.getElementById("mt-titulo-in");if(!el)return;
  const c=cardAberto();const v=(el.value||"").trim();
  _editando=null;
  if(!v||v===c.titulo){renderModal();if(!v)toast("O título não pode ficar vazio",true);return;}
  c.titulo=v;mtGravar(c);
}
function mtDescKd(e){if(e.key==="Escape"){e.preventDefault();mtCancelarEdicao();}if(e.key==="Enter"&&e.ctrlKey){e.preventDefault();mtDescSalvar();}}
function mtDescSalvar(){const c=cardAberto();c.descricao=(document.getElementById("mt-desc-in").value||"").trim();_editando=null;mtGravar(c,"Descrição salva");}
function mtCelulaKd(e,campo){if(e.key==="Enter"){e.preventDefault();e.target.blur();}if(e.key==="Escape"){e.preventDefault();_editando=null;renderModal();}}
function mtCelulaSalvar(campo){
  if(_editando!==campo)return;
  const el=document.getElementById("mt-ed-"+campo);if(!el)return;
  const c=cardAberto();const v=(el.value||"").trim();
  _editando=null;
  if(campo==="estimativa")c.estimativa=v===""?null:Math.max(0,parseFloat(v)||0);
  else c.link=v||null;
  mtGravar(c);
}
function mtArquivar(){const cid=modalCardId;fecharCard();arquivarCard(cid);}
function mtExcluir(){
  const c=cardAberto();if(!c)return;
  modalConfirm('Excluir o card "'+trunc(c.titulo,60)+'"? Subtarefas e comentários vão junto.',async()=>{
    try{await apiExcluirCard(c.id);fecharCard();toast("Card excluído");}
    catch(e){toast("Erro ao excluir: "+e.message,true);}
  });
}

// ── POPOVERS DO MODAL (etiquetas, responsaveis, datas, projeto, capa) ──
// Ficam abertos mesmo quando o modal e redesenhado (ex.: marcar uma etiqueta)
let _mtPop=null;
function mtPop(e,tipo){
  e.stopPropagation();
  if(_mtPop&&_mtPop.tipo===tipo){mtPopFechar();return;}
  const r=e.currentTarget.getBoundingClientRect();
  _mtPop={tipo,left:r.left,top:r.bottom+6};
  _mtPopDesenhar();
}
function _mtPopDesenhar(){
  const card=cardAberto();if(!card||!_mtPop)return;
  let p=document.getElementById("mt-pop");
  if(!p){p=document.createElement("div");p.id="mt-pop";p.className="pop on";p.onclick=ev=>ev.stopPropagation();document.getElementById("modal").appendChild(p);}
  p.innerHTML=popConteudoHTML(_mtPop.tipo,card,"mt");
  p.style.left=Math.max(8,Math.min(_mtPop.left,innerWidth-p.offsetWidth-8))+"px";
  p.style.top=Math.max(8,Math.min(_mtPop.top,innerHeight-p.offsetHeight-8))+"px";
}
function mtPopFechar(){_mtPop=null;const p=document.getElementById("mt-pop");if(p)p.remove();}
document.addEventListener("click",e=>{if(_mtPop&&!e.target.closest("#mt-pop,[data-pop]"))mtPopFechar();},true);
function mtAlternarEtq(id){const c=cardAberto();const l=c.etiquetas||(c.etiquetas=[]);const i=l.indexOf(id);if(i>=0)l.splice(i,1);else l.push(id);renderModal();mtGravar(c);}
function mtAlternarResp(uidUsuario){const c=cardAberto();const l=c.responsaveis||(c.responsaveis=[]);const i=l.indexOf(uidUsuario);if(i>=0)l.splice(i,1);else l.push(uidUsuario);renderModal();mtGravar(c);}
function mtSalvarProjeto(){const c=cardAberto();c.projeto_id=document.getElementById("mt-proj").value||null;c.sprint_id=c.projeto_id?(document.getElementById("mt-sprint").value||null):null;mtPopFechar();mtGravar(c,"Projeto atualizado");}
function mtCapa(cor){const c=cardAberto();c.capa=cor||null;mtPopFechar();mtGravar(c);}
function mtDatas(remover){const c=cardAberto();c.data_inicio=remover?null:(document.getElementById("mt-ini").value||null);c.data_fim=remover?null:(document.getElementById("mt-fim").value||null);mtPopFechar();mtGravar(c,"Datas salvas");}

// ── COMENTARIOS ──
async function mtComentar(){
  const ta=document.getElementById("mt-cmt-novo");const txt=(ta?ta.value:"").trim();
  if(!txt){if(ta)ta.focus();return;}
  try{await apiComentar(modalCardId,txt);renderModal();}
  catch(e){toast("Erro ao comentar: "+e.message,true);}
}
function _cmtPorId(id){return comentariosDe(cardAberto()).find(c=>c.id===id);}
function mtCmtEditar(id){_cmtEditando=id;_editando=null;renderModal();}
function mtCmtCancelar(){_cmtEditando=null;renderModal();}
async function mtCmtSalvarEdicao(id){
  const c=_cmtPorId(id);const txt=(document.getElementById("mt-cmt-ed").value||"").trim();
  if(!c||!txt){toast("O comentário não pode ficar vazio",true);return;}
  try{await apiEditarComentario(c,txt);_cmtEditando=null;renderModal();}
  catch(e){toast("Erro ao editar: "+e.message,true);}
}
function mtCmtExcluir(id){
  const c=_cmtPorId(id);if(!c)return;
  modalConfirm("Excluir este comentário?",async()=>{
    try{await apiExcluirComentario(c);renderModal();}catch(e){toast("Erro ao excluir: "+e.message,true);}
  });
}
