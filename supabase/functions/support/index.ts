import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GAME_BOT_TOKEN = Deno.env.get("BOT_TOKEN") || "";
const SUPPORT_BOT_TOKEN = Deno.env.get("SUPPORT_BOT_TOKEN") || "";
const ADMIN_IDS = new Set([5528583899]);
const BOT_USERNAME = "CryptoEmpire_HelpBot";
const FUNCTION_URL = Deno.env.get("SUPABASE_URL") + "/functions/v1/support";
const enc = new TextEncoder();
const CORS = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type, authorization, apikey, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(v:unknown,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...CORS,"Content-Type":"application/json"}});
const fail=(e:string,s=400)=>json({ok:false,error:e},s);
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
async function hmac(key:Uint8Array,msg:string){const k=await crypto.subtle.importKey("raw",key,{name:"HMAC",hash:"SHA-256"},false,["sign"]);return new Uint8Array(await crypto.subtle.sign("HMAC",k,enc.encode(msg)))}
const hex=(b:Uint8Array)=>[...b].map(x=>x.toString(16).padStart(2,"0")).join("");
async function sha(s:string){return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(s))))}
async function verifyInitData(raw:string){
 if(!GAME_BOT_TOKEN||!raw)return null;
 const p=new URLSearchParams(raw),hash=p.get("hash");if(!hash)return null;p.delete("hash");
 const check=[...p.entries()].map(([k,v])=>k+"="+v).sort().join("\n");
 const secret=await hmac(enc.encode("WebAppData"),GAME_BOT_TOKEN);
 if(hex(await hmac(secret,check))!==hash)return null;
 const date=Number(p.get("auth_date")||0),now=Date.now()/1000;
 if(!date||now-date>86400||date>now+60)return null;
 try{const u=JSON.parse(p.get("user")||"null");return u&&Number.isSafeInteger(Number(u.id))&&Number(u.id)>0?u:null}catch{return null}
}
function token(){const b=new Uint8Array(32);crypto.getRandomValues(b);return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"")}
async function tg(method:string,payload:Record<string,unknown>={}){
 if(!SUPPORT_BOT_TOKEN)throw new Error("support_token_missing");
 const r=await fetch("https://api.telegram.org/bot"+SUPPORT_BOT_TOKEN+"/"+method,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 const j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw new Error("telegram_"+method+"_failed");return j.result;
}
async function ensureWebhook(){
 await tg("setMyName",{name:"Crypto Empire | Поддержка"});
 await tg("setMyDescription",{description:"Официальная поддержка игры Crypto Empire. Напиши сюда, если нужна помощь с игрой, аккаунтом или покупками."});
 await tg("setMyShortDescription",{short_description:"Официальная поддержка Crypto Empire 🎧"});
 const secret=await sha(SUPPORT_BOT_TOKEN+":crypto-empire-support-webhook-v1");
 const info=await tg("getWebhookInfo");
 if(info.url!==FUNCTION_URL)await tg("setWebhook",{url:FUNCTION_URL,secret_token:secret,allowed_updates:["message"],drop_pending_updates:false});
 await tg("setMyCommands",{commands:[{command:"start",description:"Начать работу с поддержкой"}],scope:{type:"default"}});
 for(const id of ADMIN_IDS){await tg("setMyCommands",{commands:[{command:"start",description:"Начать работу с поддержкой"},{command:"reply",description:"Ответить игроку: /reply ID текст"}],scope:{type:"chat",chat_id:id}})}
}
async function send(chat:number,text:string){return await tg("sendMessage",{chat_id:chat,text,disable_web_page_preview:true})}
async function webhook(req:Request){
 const secret=await sha(SUPPORT_BOT_TOKEN+":crypto-empire-support-webhook-v1");
 if(req.headers.get("x-telegram-bot-api-secret-token")!==secret)return new Response("forbidden",{status:403});
 let u:any;try{u=await req.json()}catch{return new Response("bad json",{status:400})}
 if(!Number.isSafeInteger(Number(u.update_id)))return new Response("ok");
 const {error:dup}=await db.from("ce_support_processed_updates").insert({update_id:Number(u.update_id)});
 if(dup){if(dup.code==="23505")return new Response("ok");return new Response("retry",{status:500})}
 const m=u.message;if(!m?.from||m.from.is_bot||m.chat?.type!=="private")return new Response("ok");
 const from=Number(m.from.id),chat=Number(m.chat.id),text=typeof m.text==="string"?m.text.trim():"";
 try{
  if(ADMIN_IDS.has(from)){
   if(/^\/start(?:@\w+)?(?:\s|$)/.test(text)){await send(chat,"Панель поддержки Crypto Empire.\nОтвет: /reply ID текст ответа");return new Response("ok")}
   const a=/^\/reply(?:@\w+)?\s+(?:ID:\s*)?(\d+)\s+([\s\S]{1,3500})$/i.exec(text);
   if(!a){if(text)await send(chat,"Формат ответа: /reply ID текст ответа\nID — номер обращения или Telegram ID игрока.");return new Response("ok")}
   const targetId=Number(a[1]);
   let {data:orig,error}=await db.from("ce_support_messages").select("id,tg_id,chat_id").eq("id",targetId).eq("sender","player").maybeSingle();
   if(error)throw error;
   if(!orig){
    const {data:player,error:playerError}=await db.from("ce_support_chats").select("tg_id,chat_id").eq("tg_id",targetId).maybeSingle();
    if(playerError)throw playerError;
    if(!player){await send(chat,"Игрок не найден или ещё не подключил поддержку. Проверь Telegram ID или номер обращения.");return new Response("ok")}
    orig=player;
   }
   const answer=a[2].trim();await send(Number(orig.chat_id),"💬 Ответ поддержки:\n\n"+answer);
   const {error:save}=await db.from("ce_support_messages").insert({tg_id:orig.tg_id,chat_id:orig.chat_id,sender:"admin",body:answer,admin_tg_id:from});
   if(save)throw save;await send(chat,"✅ Ответ отправлен игроку #"+orig.tg_id);return new Response("ok")
  }
  if(/^\/start(?:@\w+)?(?:\s|$)/.test(text)){
   const t=text.split(/\s+/,2)[1]||"";
   if(!/^[A-Za-z0-9_-]{32,64}$/.test(t)){await send(chat,"👋 Добро пожаловать в поддержку Crypto Empire!\n\nЗдесь можно получить помощь с игрой, аккаунтом и покупками.\n\nЧтобы написать нам, открой игру → Профиль → Поддержка и нажми кнопку перехода в бот. После подключения просто отправь свой вопрос — мы получим его и ответим здесь. 💬");return new Response("ok")}
   const {data:l}=await db.from("ce_support_links").select("id,tg_id").eq("token_hash",await sha(t)).is("used_at",null).gt("expires_at",new Date().toISOString()).maybeSingle();
   if(!l){await send(chat,"Ссылка устарела. Получи новую в профиле игры.");return new Response("ok")}
   const {data:used}=await db.from("ce_support_links").update({used_at:new Date().toISOString()}).eq("id",l.id).is("used_at",null).select("id").maybeSingle();
   if(!used){await send(chat,"Ссылка уже использована. Получи новую в игре.");return new Response("ok")}
   const {error}=await db.from("ce_support_chats").upsert({tg_id:l.tg_id,chat_id:chat,username:m.from.username||null,first_name:String(m.from.first_name||"").slice(0,80)||null,linked_at:new Date().toISOString()},{onConflict:"tg_id"});
   if(error)throw error;await send(chat,"👋 Добро пожаловать в поддержку Crypto Empire!\n\n✅ Твой игровой аккаунт успешно подключён.\n\nЕсли нужна помощь с игрой, аккаунтом или покупками — просто напиши сюда. Мы получим твоё сообщение и ответим в этом чате. 💬");return new Response("ok")
  }
  if(!text){await send(chat,"Пока принимаю только текстовые сообщения.");return new Response("ok")}
  if(text.length>3500){await send(chat,"Слишком длинное сообщение. Раздели его на части до 3500 символов.");return new Response("ok")}
  const {data:c,error}=await db.from("ce_support_chats").select("tg_id").eq("chat_id",chat).maybeSingle();
  if(error||!c){await send(chat,"Сначала привяжи аккаунт через Профиль → Поддержка в игре.");return new Response("ok")}
  const since=new Date(Date.now()-600000).toISOString();
  const {count,error:cntErr}=await db.from("ce_support_messages").select("id",{count:"exact",head:true}).eq("tg_id",c.tg_id).eq("sender","player").gte("created_at",since);
  if(cntErr)throw cntErr;if((count||0)>=5){await send(chat,"Слишком много сообщений. Подожди немного.");return new Response("ok")}
  const {data:saved,error:save}=await db.from("ce_support_messages").insert({tg_id:c.tg_id,chat_id:chat,sender:"player",body:text}).select("id").single();
  if(save)throw save;
  const {data:p}=await db.from("ce_players").select("first_name,username").eq("tg_id",c.tg_id).maybeSingle();
  const title="📩 Crypto Empire · новое обращение\nИгрок: "+(p?.first_name||m.from.first_name||"Игрок")+(p?.username?" @"+p.username:"")+"\nTelegram ID: "+c.tg_id+"\nСообщение #"+saved.id+"\n\n"+text+"\n\nОтвет: /reply "+saved.id+" текст";
  for(const id of ADMIN_IDS){try{await send(id,title)}catch(e){console.error("admin notification failed",String(e))}}
  await send(chat,"✅ Мы получили твоё сообщение!\n\nНомер обращения: #"+saved.id+"\n\nОно передано команде поддержки Crypto Empire. Мы рассмотрим вопрос и ответим тебе здесь. Повторно отправлять то же сообщение не нужно. 💬");return new Response("ok")
 }catch(e){await db.from("ce_support_processed_updates").delete().eq("update_id",Number(u.update_id));console.error("support webhook failed",String(e));return new Response("retry",{status:500})}
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:CORS});
 if(req.method==="POST"&&req.headers.has("x-telegram-bot-api-secret-token"))return await webhook(req);
 if(req.method!=="POST")return fail("method",405);
 let b:any;try{b=await req.json()}catch{return fail("bad_json")}
 const user=await verifyInitData(String(b.initData||""));if(!user)return fail("unauthorized",401);
 if(b.action!=="create_link")return fail("bad_action");
 if(!SUPPORT_BOT_TOKEN)return fail("support_not_configured",503);
 try{
  const id=Number(user.id),{data:p,error}=await db.from("ce_players").select("tg_id").eq("tg_id",id).maybeSingle();
  if(error)throw error;if(!p)return fail("player_not_found",404);
  await ensureWebhook();const t=token();
  const {error:insert}=await db.from("ce_support_links").insert({token_hash:await sha(t),tg_id:id,expires_at:new Date(Date.now()+600000).toISOString()});
  if(insert)throw insert;
  return json({ok:true,url:"https://t.me/"+BOT_USERNAME+"?start="+t});
 }catch(e){console.error("support link failed",String(e));return fail("support_unavailable",503)}
});
