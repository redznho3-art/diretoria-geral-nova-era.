require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const path = require("path");
const crypto = require("crypto");
const admin = require("firebase-admin");

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));

if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.applicationDefault() });
const db = admin.firestore();
const auth = admin.auth();
const PORT = process.env.PORT || 3000;
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
const PANEL_SLUG = process.env.ADMIN_PANEL_SLUG || "REDCHEFFBRSIL";

const initialRoles = [
  { id: "DGNE-SEN", tag: "[DGNE-SÊN] Sênior", title: "Diretor", order: 1, description: ["Responsável por atender e resolver os tickets.", "Poderá aplicar punições a outros diretores, desde que tenha autorização do alto escalão DGNE.", "Terá permissão para realizar aulas e exames com superiores em call."] },
  { id: "DGNE-APR", tag: "[DGNE-APR] Aprendiz", title: "Diretor em Formação", order: 2, description: ["Poderá acompanhar e observar os superiores durante a realização de aulas.", "Terá a oportunidade de atuar como auxiliar nas atividades.", "Receberá acesso ao chat exclusivo da DGNE."] },
  { id: "DGNE-ALU", tag: "[DGNE-ALU] Aluno", title: "Diretor Fiscal", order: 3, description: ["Responsável por patrulhar e fiscalizar o servidor.", "Deverá acompanhar o comportamento dos membros e comunicar irregularidades.", "Deverá demonstrar excelência, responsabilidade e postura de um verdadeiro diretor."] }
];

async function seed() {
  const ref = db.collection("settings").doc("main");
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({ brand: "DIRETORIA NOVA ERA", createdAt: admin.firestore.FieldValue.serverTimestamp() });
    const batch = db.batch();
    initialRoles.forEach(r => batch.set(db.collection("roles").doc(r.id), r));
    batch.set(db.collection("lessons").doc("aula-inicial"), {
      title: "Aula Oficial DGNE",
      subtitle: "Postura, Responsabilidade e Hierarquia da Diretoria",
      sections: [
        { title: "1. Introdução", body: "Ser diretor não significa apenas possuir um cargo superior, mas também demonstrar maturidade, respeito e comprometimento." },
        { title: "2. Hierarquia", body: "Respeite seus superiores, cumpra as orientações recebidas, não ultrapasse os limites da sua autoridade e procure o alto escalão em caso de dúvidas ou conflitos." },
        { title: "3. Postura de um diretor", body: "Um bom diretor deve apresentar respeito, boa comunicação, responsabilidade, imparcialidade e comprometimento." },
        { title: "4. Atendimento de tickets", body: "Mantenha comunicação educada, analise cada situação com atenção, não favoreça conhecidos e encaminhe casos graves aos superiores." },
        { title: "5. Fiscalização", body: "Observe o comportamento dos membros, identifique irregularidades e comunique situações importantes ao alto escalão. Siga as regras e autorizações necessárias." },
        { title: "6. Comprometimento", body: "Não utilize seu cargo para benefício próprio, intimidação ou desrespeito aos demais integrantes." }
      ],
      questions: [
        { id: "q1", text: "Qual é a importância de respeitar a hierarquia?", options: ["Manter organização e respeitar responsabilidades", "Permitir ignorar superiores", "Conseguir privilégios"], answer: 0 },
        { id: "q2", text: "Um diretor pode utilizar seu cargo para benefício próprio?", options: ["Sim", "Não"], answer: 1 },
        { id: "q3", text: "Como agir durante um ticket?", options: ["Com educação e imparcialidade", "Com provocações", "Ignorando o membro"], answer: 0 },
        { id: "q4", text: "O que fazer ao identificar uma irregularidade grave?", options: ["Esconder", "Comunicar ao alto escalão", "Punir sem autorização"], answer: 1 },
        { id: "q5", text: "O que demonstra um bom diretor?", options: ["Apenas o cargo", "Atitudes responsáveis e respeitosas", "Poder sobre os outros"], answer: 1 }
      ],
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });
    await batch.commit();
  }
}
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Faça login para continuar." });
  auth.verifyIdToken(token).then(decoded => {
    req.user = decoded;
    next();
  }).catch(() => res.status(401).json({ error: "Sessão inválida. Entre novamente." }));
}
function requireAdmin(req, res, next) {
  const email = (req.user.email || "").toLowerCase();
  if (!req.user.email_verified || !ADMIN_EMAILS.includes(email)) return res.status(403).json({ error: "Acesso administrativo não autorizado." });
  next();
}
const clean = (v, max=500) => String(v ?? "").trim().slice(0, max);

app.get("/api/config", (req,res) => res.json({ panelSlug: PANEL_SLUG, brand: "DIRETORIA NOVA ERA" }));
app.get("/api/me", requireAuth, async (req,res) => {
  const ref = db.collection("users").doc(req.user.uid);
  const snap = await ref.get();
  const current = snap.exists ? snap.data() : {};
  const profile = {
    uid: req.user.uid, name: clean(req.user.name || req.user.email?.split("@")[0], 80),
    email: req.user.email || "", photoURL: req.user.picture || "",
    roleId: current.roleId || "DGNE-ALU",
    lessonsCompleted: current.lessonsCompleted || [],
    joinedAt: current.joinedAt || admin.firestore.FieldValue.serverTimestamp()
  };
  await ref.set(profile, { merge: true });
  const roleSnap = await db.collection("roles").doc(profile.roleId).get();
  const rolesSnap = await db.collection("roles").orderBy("order").get();
  const roles = rolesSnap.docs.map(d => d.data());
  const idx = roles.findIndex(r => r.id === profile.roleId);
  res.json({ profile: { ...profile, joinedAt: current.joinedAt || null }, currentRole: roleSnap.exists ? roleSnap.data() : null, nextRole: idx > 0 ? roles[idx-1] : null, roles, isAdmin: req.user.email_verified && ADMIN_EMAILS.includes((req.user.email||"").toLowerCase()) });
});
app.get("/api/roles", requireAuth, async (req,res) => {
  const s = await db.collection("roles").orderBy("order").get();
  res.json(s.docs.map(d => d.data()));
});
app.get("/api/lesson", requireAuth, async (req,res) => {
  const s = await db.collection("lessons").doc("aula-inicial").get();
  res.json(s.exists ? s.data() : { title: "Aula ainda não cadastrada", sections: [], questions: [] });
});
app.post("/api/lesson/submit", requireAuth, async (req,res) => {
  const lesson = await db.collection("lessons").doc("aula-inicial").get();
  if (!lesson.exists) return res.status(404).json({ error: "Aula não encontrada." });
  const questions = lesson.data().questions || [];
  const answers = req.body.answers || {};
  let score = 0;
  questions.forEach(q => { if (Number(answers[q.id]) === q.answer) score++; });
  const passed = questions.length > 0 && score >= Math.ceil(questions.length * 0.8);
  const result = { score, total: questions.length, passed, completedAt: admin.firestore.FieldValue.serverTimestamp() };
  await db.collection("users").doc(req.user.uid).collection("results").add(result);
  if (passed) await db.collection("users").doc(req.user.uid).set({ lessonsCompleted: admin.firestore.FieldValue.arrayUnion("aula-inicial") }, { merge: true });
  res.json(result);
});
app.get("/api/announcements", requireAuth, async (req,res) => {
  const s = await db.collection("announcements").orderBy("createdAt", "desc").limit(20).get();
  res.json(s.docs.map(d => ({ id:d.id, ...d.data() })));
});
app.get("/api/admin/:slug/check", requireAuth, requireAdmin, (req,res) => {
  if (req.params.slug !== PANEL_SLUG) return res.sendStatus(404);
  res.json({ ok: true });
});
app.get("/api/admin/:slug/roles", requireAuth, requireAdmin, async (req,res) => {
  if (req.params.slug !== PANEL_SLUG) return res.sendStatus(404);
  const s = await db.collection("roles").orderBy("order").get();
  res.json(s.docs.map(d => d.data()));
});
app.post("/api/admin/:slug/roles", requireAuth, requireAdmin, async (req,res) => {
  if (req.params.slug !== PANEL_SLUG) return res.sendStatus(404);
  const id = clean(req.body.id, 30).toUpperCase().replace(/[^A-Z0-9-]/g,"");
  if (!id) return res.status(400).json({error:"Informe um identificador de cargo."});
  const data = { id, tag:clean(req.body.tag,80), title:clean(req.body.title,80), order:Number(req.body.order)||99, description:Array.isArray(req.body.description)?req.body.description.map(x=>clean(x,300)).slice(0,10):[] };
  if (!data.tag || !data.title) return res.status(400).json({error:"Preencha nome e título do cargo."});
  await db.collection("roles").doc(id).set(data);
  res.json({ok:true, role:data});
});
app.delete("/api/admin/:slug/roles/:id", requireAuth, requireAdmin, async (req,res) => {
  if (req.params.slug !== PANEL_SLUG) return res.sendStatus(404);
  if (["DGNE-SEN","DGNE-APR","DGNE-ALU"].includes(req.params.id)) return res.status(400).json({error:"Os cargos iniciais não podem ser excluídos por esta rota."});
  await db.collection("roles").doc(req.params.id).delete();
  res.json({ok:true});
});
app.post("/api/admin/:slug/assign-role", requireAuth, requireAdmin, async (req,res) => {
  if (req.params.slug !== PANEL_SLUG) return res.sendStatus(404);
  const uid = clean(req.body.uid,128), roleId = clean(req.body.roleId,30);
  if (!uid || !(await db.collection("roles").doc(roleId).get()).exists) return res.status(400).json({error:"Usuário ou cargo inválido."});
  await db.collection("users").doc(uid).set({roleId}, {merge:true});
  res.json({ok:true});
});
app.post("/api/admin/:slug/announcements", requireAuth, requireAdmin, async (req,res) => {
  if (req.params.slug !== PANEL_SLUG) return res.sendStatus(404);
  const title=clean(req.body.title,100), body=clean(req.body.body,1000);
  if (!title || !body) return res.status(400).json({error:"Informe título e conteúdo."});
  const ref = await db.collection("announcements").add({title,body,author:req.user.email,createdAt:admin.firestore.FieldValue.serverTimestamp()});
  res.json({ok:true,id:ref.id});
});
app.post("/api/admin/:slug/keys", requireAuth, requireAdmin, async (req,res) => {
  if (req.params.slug !== PANEL_SLUG) return res.sendStatus(404);
  const count = Math.min(20, Math.max(1, Number(req.body.count)||1));
  const days = Math.min(365, Math.max(1, Number(req.body.days)||30));
  const created = [];
  for(let i=0;i<count;i++){
    const key = "DGNE-" + crypto.randomBytes(9).toString("hex").toUpperCase();
    await db.collection("keys").doc(crypto.createHash("sha256").update(key).digest("hex")).set({
      createdAt:admin.firestore.FieldValue.serverTimestamp(),
      expiresAt:admin.firestore.Timestamp.fromDate(new Date(Date.now()+days*86400000)),
      status:"active", createdBy:req.user.email, claimedBy:null
    });
    created.push(key);
  }
  res.json({keys:created,days});
});
app.post("/api/keys/redeem", requireAuth, async (req,res) => {
  const key=clean(req.body.key,80);
  const hash=crypto.createHash("sha256").update(key).digest("hex");
  const ref=db.collection("keys").doc(hash);
  const result=await db.runTransaction(async tx=>{
    const s=await tx.get(ref);
    if(!s.exists) return {error:"Chave inválida."};
    const d=s.data();
    if(d.status!=="active") return {error:"Esta chave não está ativa."};
    if(d.expiresAt.toDate()<new Date()) return {error:"Esta chave expirou."};
    if(d.claimedBy && d.claimedBy!==req.user.uid) return {error:"Esta chave já foi utilizada."};
    tx.update(ref,{claimedBy:req.user.uid,claimedAt:admin.firestore.FieldValue.serverTimestamp()});
    return {ok:true};
  });
  if(result.ok) await db.collection("users").doc(req.user.uid).set({keyActivated:true},{merge:true});
  res.status(result.ok?200:400).json(result);
});
app.use(express.static(path.join(__dirname,"public")));
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT, async ()=>{ try { await seed(); console.log(`DGNE rodando na porta ${PORT}`); } catch(e){ console.error("Falha ao iniciar/sem credenciais Firebase:",e.message); } });
