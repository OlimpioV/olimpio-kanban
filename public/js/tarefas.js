// ── SUBTAREFAS (coluna da direita do modal do card) ──
// Cada subtarefa tem texto, responsaveis, datas e status. A caixa de selecao conclui/reabre;
// clicar na linha abre o editor. "Cancelada" encerra a subtarefa sem contar no progresso.

let _tarefaAberta=null;    // id da subtarefa com o editor aberto
let _novaTarefa=false;     // formulario de nova subtarefa visivel

function redesenharTarefas(){const card=cardAberto(),el=document.getElementById("mt-lado");if(card&&el)el.innerHTML=tarefasHTML(card);}

function respChipsHTML(idBox,sel){
  return '<div class="rchips" id="'+idBox+'">'+usuarios.filter(u=>u.ativo||sel.includes(u.id)).map(u=>
    '<button type="button" class="rchip'+(sel.includes(u.id)?' on':'')+'" data-u="'+u.id+'" onclick="this.classList.toggle(\'on\')">'+avatarHTML(u.id,"rchip-av")+escHTML(u.sigla)+'</button>'
  ).join("")+'</div>';
}
function respChipsLidos(idBox){const b=document.getElementById(idBox);return b?Array.from(b.querySelectorAll(".rchip.on")).map(x=>x.getAttribute("data-u")):[];}
function statusOptionsHTML(sel){return STATUS_TAREFA.map(s=>'<option value="'+s.id+'"'+(s.id===sel?' selected':'')+'>'+s.nome+'</option>').join("");}

function tarefasHTML(card){
  const lista=tarefasDe(card);
  const pg=progressoTarefas(lista);
  const pct=pg.total?Math.round(pg.feitas/pg.total*100):0;
  const hoje=hojeStr();
  let h='<div class="st-h">'+ic("check")+'<h3>Subtarefas'+(pg.total?' <span class="mt-cont">'+pg.feitas+'/'+pg.total+'</span>':'')+'</h3>'
    +(!_novaTarefa?'<button class="btn btn-sm" onclick="abrirNovaTarefa()">'+ic("plus")+' Adicionar</button>':'')+'</div>';
  if(pg.total)h+='<div class="st-prog"><span>'+pct+'%</span><div class="st-barra"><i class="'+(pct===100?'cheia':'')+'" style="width:'+pct+'%;"></i></div></div>';
  if(!lista.length&&!_novaTarefa)h+='<div class="mt-vazio">Nenhuma subtarefa. Quebre o card em passos menores.</div>';
  lista.forEach(t=>{
    const st=statusTarefa(t.status);
    const feita=tarefaFeita(t),cancelada=t.status==="cancelada";
    const atrasada=!tarefaEncerrada(t)&&t.data_fim&&t.data_fim<hoje;
    const aberta=_tarefaAberta===t.id;
    const datas=(t.data_inicio||t.data_fim)?'<span class="st-data'+(atrasada?' atraso':'')+'">'+(t.data_inicio?fmtData(t.data_inicio):"")+(t.data_inicio&&t.data_fim?" a ":"")+(t.data_fim?fmtData(t.data_fim):"")+'</span>':"";
    h+='<div class="st'+(feita?' feita':'')+(cancelada?' cancelada':'')+'">'
      +'<div class="st-linha" onclick="alternarEditorTarefa(\''+t.id+'\')">'
      +'<input type="checkbox" class="st-chk" title="'+(feita?'Reabrir':'Concluir')+'" aria-label="Concluir subtarefa"'+(feita?' checked':'')+' onclick="event.stopPropagation()" onchange="concluirTarefa(\''+t.id+'\',this.checked)"/>'
      +'<div class="st-c"><div class="st-t">'+escHTML(t.texto)+'</div><div class="st-m">'
      +'<span class="pill pill-p"><i style="background:'+st.cor+';"></i>'+st.nome+'</span>'
      +(t.responsaveis||[]).map(u=>'<span class="st-resp" style="background:'+corAvatar(u)+';" title="'+escHTML(nomeDe(u))+'">'+escHTML(siglaDe(u))+'</span>').join("")
      +datas+(feita&&t.concluida_em?'<span class="st-data ok">Concluída em '+fmtData(t.concluida_em)+'</span>':'')
      +'</div></div><span class="st-chev'+(aberta?' aberto':'')+'">'+ic("chevdown")+'</span></div>';
    if(aberta){
      h+='<div class="st-ed">'
        +'<div><div class="mt-fl">Descrição</div><input class="mt-in" id="te-txt" maxlength="500" value="'+escHTML(t.texto)+'" onkeydown="if(event.key===\'Enter\'){event.preventDefault();salvarTarefa(\''+t.id+'\');}if(event.key===\'Escape\'){event.preventDefault();alternarEditorTarefa(\''+t.id+'\');}"/></div>'
        +'<div><div class="mt-fl">Responsáveis</div>'+respChipsHTML("te-resps",t.responsaveis||[])+'</div>'
        +'<div><div class="mt-fl">Status</div><select class="mt-in" id="te-st">'+statusOptionsHTML(t.status)+'</select></div>'
        +'<div class="g2"><div><div class="mt-fl">Início</div><input type="date" class="mt-in" id="te-di" value="'+(t.data_inicio||"")+'"/></div><div><div class="mt-fl">Vencimento</div><input type="date" class="mt-in" id="te-df" value="'+(t.data_fim||"")+'"/></div></div>'
        +'<div class="st-ed-pe"><button class="btn btn-sm btn-perigo" onclick="excluirTarefa(\''+t.id+'\')">Excluir</button><button class="btn btn-sm btn-primario" onclick="salvarTarefa(\''+t.id+'\')">Salvar</button></div>'
        +'</div>';
    }
    h+='</div>';
  });
  if(_novaTarefa){
    h+='<div class="st-nova">'
      +'<textarea class="mt-in mt-in-ta" id="nt-txt" rows="2" maxlength="500" placeholder="Descreva a subtarefa... (Enter adiciona, Esc fecha)" onkeydown="novaTarefaKd(event)"></textarea>'
      +'<div class="mt-fl">Responsáveis</div>'+respChipsHTML("nt-resps",[])
      +'<div class="g2"><div><div class="mt-fl">Início</div><input type="date" class="mt-in" id="nt-di"/></div><div><div class="mt-fl">Vencimento</div><input type="date" class="mt-in" id="nt-df"/></div></div>'
      +'<div class="st-ed-pe"><button class="btn btn-sm btn-txt" onclick="fecharNovaTarefa()">Cancelar</button><button class="btn btn-sm btn-primario" id="nt-ok" onclick="salvarNovaTarefa()">Adicionar</button></div>'
      +'</div>';
  }
  return h;
}

function alternarEditorTarefa(id){_tarefaAberta=_tarefaAberta===id?null:id;redesenharTarefas();const el=document.getElementById("te-txt");if(el)el.focus();}
function abrirNovaTarefa(){
  _novaTarefa=true;_tarefaAberta=null;redesenharTarefas();
  const ta=document.getElementById("nt-txt");if(ta){ta.focus();ta.scrollIntoView({block:"nearest",behavior:"smooth"});}
}
function fecharNovaTarefa(){_novaTarefa=false;redesenharTarefas();}
function novaTarefaKd(e){
  if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();salvarNovaTarefa();}
  else if(e.key==="Escape"){e.preventDefault();fecharNovaTarefa();}
}
async function salvarNovaTarefa(){
  const card=cardAberto();if(!card)return;
  const ta=document.getElementById("nt-txt");const texto=(ta.value||"").trim();
  if(!texto){ta.focus();return;}
  const resps=respChipsLidos("nt-resps"),di=document.getElementById("nt-di").value||null,df=document.getElementById("nt-df").value||null;
  const btn=document.getElementById("nt-ok");if(btn)btn.disabled=true;
  const ordem=tarefasDe(card).reduce((m,t)=>Math.max(m,t.ordem||0),0)+1;
  try{
    await apiSalvarTarefa({id:uid(),card_id:card.id,texto,responsaveis:resps,data_inicio:di,data_fim:df,status:"a_fazer",ordem});
    redesenharTarefas();
    // mantem o formulario aberto (com os mesmos responsaveis) para incluir varias em sequencia
    const box=document.getElementById("nt-resps");if(box)box.querySelectorAll(".rchip").forEach(b=>b.classList.toggle("on",resps.includes(b.getAttribute("data-u"))));
    const n=document.getElementById("nt-txt");if(n)n.focus();
  }catch(e){toast("Erro ao adicionar: "+e.message,true);if(btn)btn.disabled=false;}
}
function _tarefaPorId(id){const card=cardAberto();return card?tarefasDe(card).find(t=>t.id===id):null;}
async function concluirTarefa(id,marcar){
  const t=_tarefaPorId(id);if(!t)return;
  try{await apiSalvarTarefa(Object.assign({},t,{status:marcar?"concluida":"em_andamento"}));}
  catch(e){toast("Erro: "+e.message,true);}
  redesenharTarefas();
}
async function salvarTarefa(id){
  const t=_tarefaPorId(id);if(!t)return;
  const texto=(document.getElementById("te-txt").value||"").trim();
  if(!texto){toast("Informe a descrição",true);return;}
  const novo=Object.assign({},t,{texto,responsaveis:respChipsLidos("te-resps"),status:document.getElementById("te-st").value,
    data_inicio:document.getElementById("te-di").value||null,data_fim:document.getElementById("te-df").value||null});
  try{await apiSalvarTarefa(novo);_tarefaAberta=null;redesenharTarefas();toast("Subtarefa salva");}
  catch(e){toast("Erro ao salvar: "+e.message,true);}
}
function excluirTarefa(id){
  const t=_tarefaPorId(id);if(!t)return;
  modalConfirm("Excluir esta subtarefa?",async()=>{
    try{await apiExcluirTarefa(t);_tarefaAberta=null;redesenharTarefas();}
    catch(e){toast("Erro ao excluir: "+e.message,true);}
  });
}
