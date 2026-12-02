// ── ESTADO GLOBAL E UTILITARIOS ──
// Tudo que o app carrega do servidor fica nestas variaveis; as telas leem daqui e
// gravam pela camada de api.js. Nao ha framework: cada tela monta seu HTML por string.

// Cores disponiveis para colunas, capas de card, projetos e etiquetas
const CORES = ["#0c66e4","#946f00","#1f845a","#8f4fbb","#ae4787","#c9372c","#227d9b","#a54800","#5e4db2","#5b7f24","#626f86"];
const CORES_COLUNA = ["#3b82f6","#f59e0b","#22c55e","#a855f7","#ec4899","#ef4444","#14b8a6","#f97316","#6366f1","#84cc16","#94a3b8"];

// Colunas virtuais do modo "agrupar por prazo"
const PRAZO_COLS = [
  {id:"hoje",      label:"Hoje",        cor:"#f97316"},
  {id:"amanha",    label:"Amanhã",      cor:"#2b76e5"},
  {id:"semana",    label:"Mais adiante",cor:"#7c3aed"},
  {id:"sem_prazo", label:"Sem prazo",   cor:"#94a3b8"},
  {id:"concluida", label:"Concluídos",  cor:"#22c55e"},
];

// Status das subtarefas (fixos; "cancelada" encerra mas nao conta como feita)
const STATUS_TAREFA = [
  {id:"a_fazer",      nome:"A fazer",      cor:"#94a3b8", fim:false},
  {id:"em_andamento", nome:"Em andamento", cor:"#2b76e5", fim:false},
  {id:"bloqueada",    nome:"Bloqueada",    cor:"#e2445c", fim:false},
  {id:"concluida",    nome:"Concluída",    cor:"#22c55e", fim:true},
  {id:"cancelada",    nome:"Cancelada",    cor:"#626f86", fim:true},
];

// Dados vindos do servidor
let eu = null;              // usuario logado {id,nome,email,sigla,admin}
let usuarios = [];          // todos os usuarios (para responsaveis e autores)
let COLS = [];              // colunas do quadro [{id,label,cor,ordem,concluida}]
let ETQS = [];              // etiquetas [{id,nome,cor}]
let projetos = [];
let sprints = [];
let cards = [];
let tarefasPorCard = {};    // card_id -> [tarefas]
let comentariosPorCard = {};// card_id -> [comentarios]

// Estado da interface
let viewMode = "kanban";    // "kanban" | "lista"
let agruparPor = "status";  // "status" | "prazo"
const filtros = {projeto:"", sprint:"", etiqueta:"", resp:"", status:"", busca:""};
let modalCardId = null;

// ── UTILITARIOS ──
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8);}
function escHTML(s){return (s==null?"":String(s)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
function trunc(s,n){s=s||"";return s.length>n?s.slice(0,n)+"...":s;}
function porOrdem(a,b){return (a.ordem||0)-(b.ordem||0);}

// Datas sempre como texto "AAAA-MM-DD" (sem fuso)
function fmtYMD(d){const m=d.getMonth()+1,dia=d.getDate();return d.getFullYear()+"-"+(m<10?"0":"")+m+"-"+(dia<10?"0":"")+dia;}
function hojeStr(){return fmtYMD(new Date());}
function addDias(str,n){const p=str.split("-");const d=new Date(+p[0],+p[1]-1,+p[2]);d.setDate(d.getDate()+n);return fmtYMD(d);}
function fmtData(d){if(!d)return "";const p=String(d).slice(0,10).split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:d;}
const MESES_CURTOS=["jan.","fev.","mar.","abr.","mai.","jun.","jul.","ago.","set.","out.","nov.","dez."];
function fmtDataCurta(d){if(!d)return "";const p=String(d).split("-");if(p.length<3)return d;let s=parseInt(p[2],10)+" de "+MESES_CURTOS[parseInt(p[1],10)-1];if(p[0]!==String(new Date().getFullYear()))s+=" de "+p[0];return s;}

// Buscas rapidas nas listas carregadas
function usuarioPorId(id){return usuarios.find(u=>u.id===id)||null;}
function projetoPorId(id){return projetos.find(p=>p.id===id)||null;}
function sprintPorId(id){return sprints.find(s=>s.id===id)||null;}
function etiquetaPorId(id){return ETQS.find(e=>e.id===id)||null;}
function colunaPorId(id){return COLS.find(c=>c.id===id)||null;}
function colunasOrdenadas(){return COLS.slice().sort(porOrdem);}
function sprintsDoProjeto(pid){return sprints.filter(s=>s.projeto_id===pid);}

// Cor estavel por usuario (avatar)
const CORES_AVATAR=["#2b76e5","#7c3aed","#0f766e","#c2410c","#be185d","#4d7c0f","#1d4ed8","#9333ea","#b45309","#0e7490"];
function corAvatar(chave){let h=0;const s=String(chave||"");for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return CORES_AVATAR[h%CORES_AVATAR.length];}
function siglaDe(uidUsuario){const u=usuarioPorId(uidUsuario);return u?u.sigla:"?";}
function nomeDe(uidUsuario){const u=usuarioPorId(uidUsuario);return u?u.nome:"Usuário removido";}
function avatarHTML(uidUsuario,cls){return '<span class="'+(cls||"av")+'" title="'+escHTML(nomeDe(uidUsuario))+'" style="background:'+corAvatar(uidUsuario)+';">'+escHTML(siglaDe(uidUsuario))+'</span>';}

// ── AVISOS E DIALOGOS ──
let _toastTimer=null;
function toast(msg,erro){
  const el=document.getElementById("toast");if(!el)return;
  el.textContent=msg;el.classList.toggle("erro",!!erro);el.classList.add("show");
  clearTimeout(_toastTimer);_toastTimer=setTimeout(()=>el.classList.remove("show"),3000);
}
function fecharDialogo(){document.getElementById("dialogo").innerHTML="";}
// Confirmacao simples (dialogo por cima do modal do card)
function modalConfirm(msg,onOk,rotuloOk){
  const d=document.getElementById("dialogo");
  d.innerHTML='<div class="overlay overlay-centro" onclick="if(event.target===this)fecharDialogo()"><div class="caixa caixa-p">'
    +'<div class="caixa-tit">'+escHTML(msg)+'</div>'
    +'<div class="caixa-acoes"><button class="btn" onclick="fecharDialogo()">Cancelar</button><button class="btn btn-perigo" id="dlg-ok">'+escHTML(rotuloOk||"Excluir")+'</button></div></div></div>';
  document.getElementById("dlg-ok").onclick=()=>{fecharDialogo();onOk();};
}
// Pergunta um texto (ex.: nome da nova coluna)
function modalInput(titulo,placeholder,onOk,valor){
  const d=document.getElementById("dialogo");
  d.innerHTML='<div class="overlay overlay-centro" onclick="if(event.target===this)fecharDialogo()"><div class="caixa caixa-p">'
    +'<div class="caixa-tit">'+escHTML(titulo)+'</div><input class="campo" id="dlg-in" maxlength="120" placeholder="'+escHTML(placeholder)+'"/>'
    +'<div class="caixa-acoes"><button class="btn" onclick="fecharDialogo()">Cancelar</button><button class="btn btn-primario" id="dlg-ok">Confirmar</button></div></div></div>';
  const inp=document.getElementById("dlg-in");inp.value=valor||"";
  const ok=()=>{const v=inp.value.trim();if(!v){inp.focus();return;}fecharDialogo();onOk(v);};
  document.getElementById("dlg-ok").onclick=ok;
  inp.onkeydown=e=>{if(e.key==="Enter")ok();if(e.key==="Escape")fecharDialogo();};
  setTimeout(()=>{inp.focus();inp.select();},30);
}
