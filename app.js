// Configure os dados do seu app em Firebase Console > Configurações do projeto > Seus apps.
const firebaseConfig = {
  apiKey: "AIzaSyC6WYbXfMoq9JPimP8iozksfaWo7ylqFyg",
  authDomain: "diretoria-nova-era.firebaseapp.com",
  projectId: "diretoria-nova-era",
  appId: "1:478184066964:web:28a5b545eb41cd6f81c981"
};
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const $ = s => document.querySelector(s);
let token=null, me=null, config=null;
async function api(url, options={}) {
  const r=await fetch(url,{...options,headers:{...(options.headers||{}),Authorization:"Bearer "+token,"Content-Type":"application/json"}});
  const data=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(data.error||"Não foi possível concluir.");
  return data;
}
$("#googleLogin").onclick=async()=>{
  $("#loginStatus").textContent="Abrindo login Google...";
  try{const provider=new firebase.auth.GoogleAuthProvider();await auth.signInWithPopup(provider);}
  catch(e){$("#loginStatus").textContent=e.message;}
};
$("#logout").onclick=()=>auth.signOut();
auth.onAuthStateChanged(async user=>{
  if(!user){token=null;me=null;$("#welcome").classList.remove("hidden");$("#app").classList.add("hidden");$("#logout").classList.add("hidden");return;}
  try{await user.reload();token=await user.getIdToken(true);me=await api("/api/me");config=await (await fetch("/api/config")).json();
    $("#welcome").classList.add("hidden");$("#app").classList.remove("hidden");$("#logout").classList.remove("hidden");showTab("home");
  }catch(e){$("#loginStatus").textContent=e.message;}
});
$("#tabs").addEventListener("click",e=>{const b=e.target.closest("button[data-tab]");if(b)showTab(b.dataset.tab);});
function showTab(tab){document.querySelectorAll("#tabs button").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));({home:home,lesson:lesson,hierarchy:hierarchy,profile:profile})[tab]();}
async function home(){const announcements=await api("/api/announcements");$("#view").innerHTML=`<section class="panel"><span class="eyebrow">ÁREA DO MEMBRO</span><h2>Bem-vindo(a), ${esc(me.profile.name)}</h2><p class="mutedline">Acompanhe suas atividades e mantenha o compromisso com a Diretoria Nova Era.</p><div class="card"><b>Seu cargo atual</b><p>${esc(me.currentRole?.tag||"DGNE-ALU")} — ${esc(me.currentRole?.title||"Diretor Fiscal")}</p></div><div class="card"><b>Comunicados</b>${announcements.length?announcements.map(a=>`<p><b>${esc(a.title)}</b><br>${esc(a.body)}</p>`).join(""):"<p class='mutedline'>Nenhum comunicado publicado.</p>"}</div></section>`;}
async function lesson(){const l=await api("/api/lesson");$("#view").innerHTML=`<section class="panel"><span class="eyebrow">FORMAÇÃO INSTITUCIONAL</span><h2>${esc(l.title)}</h2><p class="mutedline">${esc(l.subtitle||"")}</p>${(l.sections||[]).map(s=>`<div class="card"><h3>${esc(s.title)}</h3><p class="mutedline">${esc(s.body)}</p></div>`).join("")}<h2>Avaliação final</h2><form id="quiz">${(l.questions||[]).map((q,i)=>`<div class="question"><b>${i+1}. ${esc(q.text)}</b>${q.options.map((o,j)=>`<label><input type="radio" name="${esc(q.id)}" value="${j}" required> ${esc(o)}</label>`).join("")}</div>`).join("")}<button>Enviar avaliação</button></form><p id="quizResult"></p></section>`;
$("#quiz").onsubmit=async e=>{e.preventDefault();const answers={};new FormData(e.target).forEach((v,k)=>answers[k]=Number(v));try{const r=await api("/api/lesson/submit",{method:"POST",body:JSON.stringify({answers})});$("#quizResult").innerHTML=`<b class="${r.passed?"success":"error"}">${r.passed?"Aprovado!":"Ainda não aprovado."} Resultado: ${r.score}/${r.total}. ${r.passed?"Conclusão registrada no seu perfil.":"Revise a aula e tente novamente."}</b>`;if(r.passed)me=await api("/api/me");}catch(err){$("#quizResult").textContent=err.message;}};
}
async function hierarchy(){const roles=await api("/api/roles");$("#view").innerHTML=`<section class="panel"><span class="eyebrow">ESTRUTURA ORGANIZACIONAL</span><h2>Hierarquia DGNE</h2><p class="mutedline">Conheça os cargos, suas atribuições e responsabilidades.</p>${roles.sort((a,b)=>a.order-b.order).map(r=>`<div class="card"><div class="role-tag">${esc(r.tag)}</div><div class="role-title">${esc(r.title)}</div><ul>${(r.description||[]).map(d=>`<li>${esc(d)}</li>`).join("")}</ul></div>`).join("")}</section>`;}
async function profile(){const p=me.profile;$("#view").innerHTML=`<section class="panel"><span class="eyebrow">ÁREA PESSOAL</span><div class="profilehead">${p.photoURL?`<img class="avatar" src="${esc(p.photoURL)}">`:"<div class='avatar'></div>"}<div><h2>${esc(p.name)}</h2><small>${esc(p.email)}</small></div></div><div class="card"><b>Cargo atual</b><p>${esc(me.currentRole?.tag||"DGNE-ALU")} — ${esc(me.currentRole?.title||"Diretor Fiscal")}</p></div><div class="card"><b>Próximo cargo na hierarquia</b><p>${me.nextRole?esc(me.nextRole.tag)+" — "+esc(me.nextRole.title):"Você está no nível mais alto cadastrado."}</p><small>A promoção depende de avaliação e autorização da administração.</small></div><div class="card"><b>Formação</b><p>${(p.lessonsCompleted||[]).length} aula(s) concluída(s)</p><small>${(p.lessonsCompleted||[]).includes("aula-inicial")?"Aula oficial DGNE concluída.":"Aula oficial DGNE pendente."}</small></div>${me.isAdmin?`<div class="card"><b>Administração</b><p>Conta autorizada para administração.</p><button id="adminOpen">Abrir painel restrito</button></div>`:""}</section>`;
const b=$("#adminOpen");if(b)b.onclick=()=>adminLogin();}
async function adminLogin(){const slug=prompt("Identificador do painel administrativo:");if(slug!==config.panelSlug){alert("Identificador incorreto.");return;}try{await api(`/api/admin/${encodeURIComponent(slug)}/check`);adminPanel(slug);}catch(e){alert(e.message);}}
async function adminPanel(slug){const roles=await api(`/api/admin/${slug}/roles`);$("#view").innerHTML=`<section class="panel"><span class="eyebrow">ÁREA RESTRITA</span><h2>Painel administrativo DGNE</h2><p class="mutedline">Gerenciamento protegido por autorização de administrador.</p><div class="card"><h3>Adicionar ou atualizar cargo</h3><form id="roleForm"><input class="field" name="id" placeholder="ID, ex.: DGNE-DIR" required><input class="field" name="tag" placeholder="Identificação vermelha" required><input class="field" name="title" placeholder="Nome do cargo" required><input class="field" name="order" type="number" placeholder="Ordem (1 é o topo)" required><textarea class="field" name="description" placeholder="Uma responsabilidade por linha"></textarea><button>Salvar cargo</button></form></div><div class="card"><h3>Cargos cadastrados</h3>${roles.map(r=>`<p><b>${esc(r.tag)}</b> — ${esc(r.title)}</p>`).join("")}</div><div class="card"><h3>Gerador de keys</h3><form id="keyForm"><input class="field" name="count" type="number" min="1" max="20" value="1" placeholder="Quantidade"><input class="field" name="days" type="number" min="1" max="365" value="30" placeholder="Validade em dias"><button>Gerar chaves</button></form><textarea id="keysOut" class="field" readonly placeholder="As chaves aparecerão aqui. Copie e guarde: elas não são exibidas novamente."></textarea></div><div class="card"><h3>Publicar comunicado</h3><form id="announcementForm"><input class="field" name="title" placeholder="Título" required><textarea class="field" name="body" placeholder="Mensagem" required></textarea><button>Publicar</button></form></div></section>`;
$("#roleForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await api(`/api/admin/${slug}/roles`,{method:"POST",body:JSON.stringify({id:f.get("id"),tag:f.get("tag"),title:f.get("title"),order:f.get("order"),description:f.get("description").split("\n").filter(Boolean)})});alert("Cargo salvo.");adminPanel(slug);}catch(err){alert(err.message);}};
$("#keyForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{const r=await api(`/api/admin/${slug}/keys`,{method:"POST",body:JSON.stringify({count:f.get("count"),days:f.get("days")})});$("#keysOut").value=r.keys.join("\n");}catch(err){alert(err.message);}};
$("#announcementForm").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);try{await api(`/api/admin/${slug}/announcements`,{method:"POST",body:JSON.stringify({title:f.get("title"),body:f.get("body")})});alert("Comunicado publicado.");e.target.reset();}catch(err){alert(err.message);}};
}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
