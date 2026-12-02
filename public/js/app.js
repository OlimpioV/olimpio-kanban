// ── LOGIN, CARGA INICIAL E ROTAS ──

// ── ROTAS POR HASH ──
// #/quadro  #/lista  #/projetos  #/etiquetas  #/usuarios  #/card/ID
// O card aberto usa replaceState (nao suja o historico); as abas usam links normais (#/...).
let _abaAtual="quadro";
function rotaMarcar(aba){_abaAtual=aba;}
function rotaCard(id){history.replaceState(null,"","#/card/"+encodeURIComponent(id));}
function rotaFecharCard(){history.replaceState(null,"","#/"+_abaAtual);}
function rotaIr(){
  if(!eu)return;
  const partes=(location.hash||"").replace(/^#\/?/,"").split("/");
  const rota=partes[0]||"quadro";
  if(rota==="card"&&partes[1]){
    const id=decodeURIComponent(partes[1]);
    if(!document.querySelector("#app.modo-quadro,#app.modo-pagina"))renderView();
    abrirCard(id);
    return;
  }
  if(modalCardId){modalCardId=null;document.getElementById("modal").innerHTML="";}
  if(rota==="lista"){viewMode="lista";renderLista();}
  else if(rota==="projetos")renderProjetos();
  else if(rota==="etiquetas")renderEtiquetas();
  else if(rota==="usuarios")renderUsuarios();
  else{viewMode="kanban";renderKanban();}
}
window.addEventListener("hashchange",rotaIr);

// ── LOGIN ──
function renderLogin(msg){
  eu=null;
  document.getElementById("modal").innerHTML="";document.getElementById("dialogo").innerHTML="";
  let lembrado="";try{lembrado=localStorage.getItem("ok_email")||"";}catch(_){}
  const app=document.getElementById("app");app.className="modo-login";
  app.innerHTML='<div class="lg"><form class="lg-cartao" id="lg-form" onsubmit="return false" novalidate>'
    +'<div class="lg-marca">'+logoSVG("lg-logo")+'<b>Olimpio Kanban</b><small>Rotinas de desenvolvimento</small></div>'
    +(msg?'<div class="lg-msg">'+escHTML(msg)+'</div>':'')
    +'<div class="lg-msg erro" id="lg-erro" hidden></div>'
    +'<div class="lg-campo"><label for="lg-email">E-mail</label><input id="lg-email" type="email" autocomplete="username" value="'+escHTML(lembrado)+'" required/></div>'
    +'<div class="lg-campo"><label for="lg-senha">Senha</label><div class="lg-cx"><input id="lg-senha" type="password" autocomplete="current-password" required/>'
    +'<button type="button" class="lg-olho" id="lg-olho" title="Mostrar senha" aria-label="Mostrar senha" onclick="alternarOlho()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button></div>'
    +'<div class="lg-caps" id="lg-caps">Caps Lock ligado</div></div>'
    +'<label class="lg-lembrar"><input type="checkbox" id="lg-lembrar"'+(lembrado?' checked':'')+'/> Lembrar meu e-mail</label>'
    +'<button type="submit" class="lg-entrar" id="lg-entrar">Entrar</button>'
    +'<p class="lg-rodape">Esqueceu a senha? Peça a um administrador para redefinir.</p>'
    +'</form></div>';
  const senha=document.getElementById("lg-senha");
  senha.addEventListener("keyup",e=>{document.getElementById("lg-caps").classList.toggle("on",!!(e.getModifierState&&e.getModifierState("CapsLock")));});
  document.getElementById("lg-form").addEventListener("submit",e=>{e.preventDefault();entrar();});
  (lembrado?senha:document.getElementById("lg-email")).focus();
}
function alternarOlho(){const s=document.getElementById("lg-senha");const ver=s.type==="password";s.type=ver?"text":"password";document.getElementById("lg-olho").title=ver?"Esconder senha":"Mostrar senha";s.focus();}
async function entrar(){
  const email=document.getElementById("lg-email").value.trim(),senha=document.getElementById("lg-senha").value;
  const erro=document.getElementById("lg-erro"),btn=document.getElementById("lg-entrar");
  const falhar=m=>{erro.textContent=m;erro.hidden=false;const f=document.getElementById("lg-form");f.classList.remove("sacode");void f.offsetWidth;f.classList.add("sacode");btn.classList.remove("carregando");};
  if(!email||!senha){falhar("Informe e-mail e senha.");return false;}
  btn.classList.add("carregando");
  try{
    const r=await apiLogin(email,senha);
    try{if(document.getElementById("lg-lembrar").checked)localStorage.setItem("ok_email",email);else localStorage.removeItem("ok_email");}catch(_){}
    eu=r.usuario;
    await carregar();
  }catch(e){falhar(e.message);}
  return false;
}
async function sair(){try{await apiLogout();}catch(_){}renderLogin("Você saiu.");}
function sessaoExpirada(){if(eu)renderLogin("Sua sessão expirou. Entre de novo.");}

// ── CARGA INICIAL ──
async function carregar(){
  const app=document.getElementById("app");app.className="modo-login";
  app.innerHTML='<div class="carregando"><div class="carregando-logo">'+logoSVG("lg-logo")+'</div><span>Carregando...</span></div>';
  try{
    const d=await apiDados();
    usuarios=d.usuarios;COLS=d.colunas;ETQS=d.etiquetas;projetos=d.projetos;sprints=d.sprints;cards=d.cards;
    tarefasPorCard={};d.tarefas.forEach(t=>{(tarefasPorCard[t.card_id]||(tarefasPorCard[t.card_id]=[])).push(t);});
    comentariosPorCard={};d.comentarios.forEach(c=>{(comentariosPorCard[c.card_id]||(comentariosPorCard[c.card_id]=[])).push(c);});
    const meu=usuarioPorId(eu.id);if(meu)eu=Object.assign({},meu);
    rotaIr();
  }catch(e){
    if(eu)app.innerHTML='<div class="carregando"><span>Não foi possível carregar os dados: '+escHTML(e.message)+'</span><button class="btn" onclick="carregar()">Tentar de novo</button></div>';
  }
}
async function iniciar(){
  let r=null;
  try{r=await apiSessao();}catch(_){}
  if(r&&r.usuario){eu=r.usuario;await carregar();}
  else renderLogin();
}
iniciar();
