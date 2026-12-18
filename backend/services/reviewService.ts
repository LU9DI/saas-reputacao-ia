/** Regras de negócio de avaliações (reviews) + anti-fraude + sentimento + push + e-mail. */
import type { Database } from 'sqlite';
import { getDb, findEmpresa } from '../lib/db.js';
import { gerarRespostaReview, gerarTagsSemanticas, analisarSentimento, aiConfigured } from '../groqService.js';
import { planTemIA, getFeedbackLimit, contarReviewsMes, assertEmpresaTokenQuota } from '../lib/quota.js';
import { assertNotHoneypot, checkDbRateByIp, checkDuplicateComment, checkMemoryRate, checkOneComplaintOnly, ensureReviewFraudColumns, hashIp, softFraudFlags, ReviewFraudError } from '../lib/reviewFraud.js';
import { notifyCrisisReview } from '../lib/push.js';
import { normalizarWhatsapp, linkWhatsapp, mensagemClienteParaEmpresa } from '../lib/whatsapp.js';
import { notificarCriticaPrivada, notificarAlertaCrise } from '../lib/notifications.js';
import { normalizeLocale } from '../lib/locale.js';
import { ensureUnidadesSchema } from '../lib/unidades.js';
import { invalidateCompanyReviewsCache } from './companyReviewsCache.js';
import { scheduleProactiveOutreach } from './dotProactiveOutreach.js';
export type ReviewInput={name?:string;comment?:string;rating:number;empresa_id?:string;empresa_ref?:string;website?:string;is_test?:boolean;ip?:string;client_whatsapp?:string;locale?:string;unidade_id?:string;proactive_consent?:boolean};
export type ReviewResult={success:true;id:number|undefined;ai:boolean;is_test?:boolean;sentiment?:string;ai_skipped_quota?:boolean;locale?:string;whatsapp_empresa_url?:string|null;whatsapp_mensagem?:string|null;google_review_url:string|null;recuperacao_whatsapp:boolean};
/** Anti-review-gating: convite Google idêntico para notas 1–5; WhatsApp é só recuperação/pendência, nunca condição do convite. Sem destino por nota. */
export function reviewOutcome(rating:number,googleReviewUrl:string|null):{google_review_url:string|null;recuperacao_whatsapp:boolean}{
  return{google_review_url:googleReviewUrl,recuperacao_whatsapp:rating<=3};
}
export class ReviewNotFoundError extends Error{status=404;constructor(message='Empresa não encontrada.'){super(message);this.name='ReviewNotFoundError';}}
export class ReviewQuotaError extends Error{status=429;constructor(message:string){super(message);this.name='ReviewQuotaError';}}
export class ReviewValidationError extends Error{status=400;constructor(message:string){super(message);this.name='ReviewValidationError';}}
export {ReviewFraudError};
async function ensureSentimentColumns(db:Database){const extras=['sentiment TEXT','sentiment_score DOUBLE PRECISION','sentiment_source TEXT','client_whatsapp TEXT','locale TEXT','unidade_id TEXT','proactive_consent INTEGER','proactive_consent_at TEXT'];for(const ddl of extras){try{await db.exec(`ALTER TABLE reviews ADD COLUMN IF NOT EXISTS ${ddl}`);}catch{try{await db.exec(`ALTER TABLE reviews ADD COLUMN ${ddl}`);}catch{}}}}
async function emailDaEmpresa(db:Database,empresaId:string):Promise<string|null>{try{const row=await db.get(`SELECT email FROM usuarios WHERE empresa_id=? AND email IS NOT NULL AND email!='' LIMIT 1`,[empresaId]);return row?.email?String(row.email):null;}catch{return null;}}
function limitarRespostaIA(texto:string,maxFrases=3,maxTokens=180):string{let text=String(texto||'').replace(/\s+/g,' ').trim();if(!text)return '';const frases=text.match(/[^.!?。！？]+[.!?。！？]+|[^.!?。！？]+$/g)||[text];text=frases.slice(0,maxFrases).join(' ').trim();const words=text.split(/\s+/).filter(Boolean);while(words.length>1&&Math.ceil(words.join(' ').length/4)>maxTokens)words.pop();text=words.join(' ').trim();if(text&&!/[.!?。！？]$/.test(text))text+='.';return text;}
export async function criarReview(input:ReviewInput,db:Database=getDb()):Promise<ReviewResult>{
  try{await ensureReviewFraudColumns(db);}catch(e:any){console.warn('ensureReviewFraudColumns:',e?.message||e);}
  try{await ensureSentimentColumns(db);}catch(e:any){console.warn('ensureSentimentColumns:',e?.message||e);}
  assertNotHoneypot(input.website);
  const name=input.name?String(input.name).slice(0,100):'';
  const comment=input.comment?String(input.comment).slice(0,500):'';
  const rating=Number(input.rating);
  if(!Number.isInteger(rating)||rating<1||rating>5)throw new ReviewValidationError('Nota inválida. Use uma nota de 1 a 5.');
  const empresaRef=String(input.empresa_id||input.empresa_ref||'').trim().slice(0,100);
  if(!empresaRef)throw new ReviewValidationError('Empresa obrigatória para registrar avaliação.');
  const isTest=Boolean(input.is_test);
  const ip=input.ip||'0.0.0.0';
  const ipHash=hashIp(ip);
  const locale=normalizeLocale(input.locale);
  const proactiveConsent=!isTest&&rating<=3&&input.proactive_consent===true;
  // WhatsApp do cliente é opcional (só recuperação/pendência); nunca exigido
  // para registrar a avaliação nem para liberar o convite Google.
  const clientWpp:string|null=!isTest&&rating<=3?normalizarWhatsapp(input.client_whatsapp):null;
  let empresaId:string|null=null;let nomeEmpresa:string|undefined;let plan='trial';let slugOrId:string|undefined;let empresaWpp:string|null=null;let googleReviewUrl:string|null=null;
  const unidadeId = input.unidade_id ? String(input.unidade_id).trim().slice(0,100) : null;
  if(empresaRef){
    const emp=await findEmpresa(empresaRef);if(!emp)throw new ReviewNotFoundError();
    if(unidadeId){
      try{await ensureUnidadesSchema(db);const unidade=await db.get(`SELECT id FROM unidades WHERE id = ? AND empresa_id = ? AND COALESCE(ativo, 1) = 1 LIMIT 1`,[unidadeId,emp.id]);if(!unidade)throw new ReviewValidationError('Unidade inválida para esta empresa.');}
      catch(e:any){if(e instanceof ReviewValidationError)throw e;throw new ReviewValidationError('Unidade inválida para esta empresa.');}
    }
    empresaId=emp.id;nomeEmpresa=emp.nome_empresa;plan=String(emp.plan||emp.status||'trial').toLowerCase();slugOrId=emp.slug||emp.id;empresaWpp=normalizarWhatsapp(emp.whatsapp_suporte);googleReviewUrl=emp.google_review_url?String(emp.google_review_url):null;
    if(!isTest){
      checkMemoryRate(ip,empresaId!);await checkDbRateByIp(db,empresaId!,ipHash);
      if(comment)await checkDuplicateComment(db,empresaId!,comment);
      await checkOneComplaintOnly(db,{empresaId:empresaId!,ipHash,clientWhatsapp:clientWpp,rating});
      const usadas=await contarReviewsMes(empresaId!);const limite=getFeedbackLimit(plan);if(usadas>=limite)throw new ReviewQuotaError(`Limite mensal de avaliações atingido (${limite}). Faça upgrade do plano.`);
    }
  }
  const flags=isTest?['teste_painel']:softFraudFlags({name:name||'Anônimo',comment,rating});
  let aiReply:string|null=null;let aiTags:string|null=null;let aiSkippedQuota=false;
  const planAllowsAi=!isTest&&planTemIA(plan)&&aiConfigured();
  let useAi=planAllowsAi;
  if(useAi&&empresaId&&rating<=3&&comment){const q=await assertEmpresaTokenQuota(empresaId,plan);if(!q.ok){useAi=false;aiSkippedQuota=true;}}
  const useAiSentiment=useAi&&Boolean(comment?.trim());
  const sentiment=await analisarSentimento(rating,comment||'',useAiSentiment,empresaId);
  if(useAi&&rating<=3&&comment){
    try{
      const[resposta,tags]=await Promise.all([gerarRespostaReview(name||'Anônimo',rating,comment,nomeEmpresa,undefined,empresaId,locale),gerarTagsSemanticas(rating,comment,empresaId,locale)]);
      aiReply=limitarRespostaIA(resposta||'',3,180)||null;
      aiTags=tags?.length?JSON.stringify(tags):null;
    }catch(e:any){console.warn('IA review (não bloqueia envio):',e?.message||e);}
  }else if(!isTest&&rating<=3&&comment){aiTags=JSON.stringify(rating<=2?['#NegativeExperience']:['#Neutral']);}
  const baseParams=[empresaId,name||'Anônimo',rating,comment||null,aiReply,aiTags];let result:any;
  const attempts=[
    {sql:`INSERT INTO reviews (empresa_id,name,rating,comment,ai_reply,ai_tags,is_test,ip_hash,fraud_flags,origin,sentiment,sentiment_score,sentiment_source,client_whatsapp,locale,unidade_id,proactive_consent,proactive_consent_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,params:[...baseParams,isTest?1:0,isTest?null:ipHash,flags.length?JSON.stringify(flags):null,isTest?'painel_teste':'publico',sentiment.label,sentiment.score,sentiment.source,clientWpp,locale,unidadeId,proactiveConsent?1:0,proactiveConsent?new Date().toISOString():null]},
    {sql:`INSERT INTO reviews (empresa_id,name,rating,comment,ai_reply,ai_tags,is_test,ip_hash,fraud_flags,origin,client_whatsapp) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,params:[...baseParams,isTest?1:0,isTest?null:ipHash,flags.length?JSON.stringify(flags):null,isTest?'painel_teste':'publico',clientWpp]},
    {sql:`INSERT INTO reviews (empresa_id,name,rating,comment,ai_reply,ai_tags) VALUES (?,?,?,?,?,?)`,params:baseParams}
  ];
  let lastErr:any;for(const a of attempts){try{result=await db.run(a.sql,a.params);lastErr=null;break;}catch(e){lastErr=e;}}if(lastErr)throw lastErr;
  if (empresaId) invalidateCompanyReviewsCache(empresaId);
  if(!isTest&&empresaId&&rating<=3){
    // Dot proativo em 24h so com consentimento explicito do formulario
    // (gate desligado por padrao; sem consentimento, nada e agendado).
    if(proactiveConsent&&clientWpp&&result?.lastID)scheduleProactiveOutreach({reviewId:result.lastID,empresaId,customerPhone:clientWpp,rating,consent:true}).catch((e)=>console.warn('dot proactive:',e?.message||e));
    notifyCrisisReview(db,{empresaId,rating,name:name||undefined,slugOrId}).catch((e)=>console.warn('push crise:',e?.message||e));
    emailDaEmpresa(db,empresaId).then(async(email)=>{if(!email)return;await notificarCriticaPrivada({email,nomeEmpresa:nomeEmpresa||'Empresa',nomeCliente:name||undefined,rating,comment,aiReply,clientWhatsapp:clientWpp,slug:slugOrId,empresaId});try{const ha24h=new Date(Date.now()-24*60*60*1000).toISOString();const row=await db.get(`SELECT COUNT(*) as n FROM reviews WHERE empresa_id=? AND rating<=2 AND COALESCE(is_test,0)=0 AND createdAt>=?`,[empresaId,ha24h]);const n=Number(row?.n||0);if(n>=3)await notificarAlertaCrise({email,nomeEmpresa:nomeEmpresa||'Empresa',quantidade:n,slug:slugOrId,empresaId});}catch{}}).catch((e)=>console.warn('e-mail crítica:',e?.message||e));
  }
  let whatsapp_empresa_url:string|null=null;let whatsapp_mensagem:string|null=null;if(!isTest&&rating<=3&&empresaWpp){whatsapp_mensagem=mensagemClienteParaEmpresa({nomeEmpresa,nomeCliente:name||undefined,rating,comment:comment||undefined});whatsapp_empresa_url=linkWhatsapp(empresaWpp,whatsapp_mensagem);}
  return{success:true,id:result?.lastID,...reviewOutcome(rating,googleReviewUrl),ai:Boolean(aiReply),is_test:isTest,sentiment:sentiment.label,ai_skipped_quota:aiSkippedQuota,locale,whatsapp_empresa_url,whatsapp_mensagem};
}
export async function listarReviews(ref:string,db:Database=getDb()){
  const emp=await findEmpresa(ref);if(!emp)throw new ReviewNotFoundError();
  await ensureReviewFraudColumns(db);await ensureSentimentColumns(db);
  const plan=String(emp.plan||emp.status||'trial').toLowerCase();
  const limite=getFeedbackLimit(plan);
  const temIa=planTemIA(plan);
  try{
    const rows=await db.all(`SELECT * FROM reviews WHERE empresa_id=? ORDER BY id DESC LIMIT ${Math.max(1, Math.min(8000, limite))}`,[emp.id]);
    return (rows||[]).map((r:any)=>temIa?r:{...r,ai_reply:null,ai_tags:null,sentiment_source:null});
  }catch{return[];}
}
