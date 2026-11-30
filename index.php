<?php
declare(strict_types=1);
/*
 * CRYPTO EMPIRE — single-file Telegram Mini App prototype.
 * Upload this file as index.php to the GitHub Pages repository root.
 * GitHub Pages does NOT execute PHP: for GitHub Pages hosting, rename to index.html.
 * This is a client-side demo. Real balances, ad verification, TON payouts and anti-cheat
 * require a backend and must never trust browser/localStorage values.
 */
?><!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta name="theme-color" content="#080d12">
<title>Crypto Empire</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>
:root{--bg:#080d12;--panel:#101a20;--panel2:#14232a;--line:#203b3c;--green:#25e58a;--gold:#ffbd43;--cyan:#36d8ef;--muted:#83969a;--text:#edf8f4;--red:#ff647c}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -20%,#153a35 0,#080d12 48%);color:var(--text);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding-bottom:88px}
header{padding:16px 14px 12px;position:sticky;top:0;z-index:5;background:#080d12ee;backdrop-filter:blur(14px);border-bottom:1px solid #19302e}
.brand{display:flex;align-items:center;justify-content:space-between}.logo{font-weight:1000;letter-spacing:1.5px;font-size:20px}.logo span{color:var(--green)}.rank{color:var(--gold);font-size:12px;font-weight:800}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:13px}.stat{background:linear-gradient(145deg,#15252b,#0e171d);border:1px solid #28413e;border-radius:13px;padding:9px;min-width:0}.stat small{display:block;color:var(--muted);font-size:9px;letter-spacing:1px}.stat b{font-size:14px;white-space:nowrap}.stat i{font-style:normal;font-size:16px;display:block;margin-top:2px}
main{padding:14px 13px 22px;max-width:760px;margin:auto}.hero{border:1px solid #2a6651;background:linear-gradient(125deg,#102b27,#101a22 60%,#172a32);border-radius:18px;padding:16px;position:relative;overflow:hidden;min-height:150px}.eyebrow{color:var(--green);font-size:10px;letter-spacing:2px;font-weight:900}.hero h1{font-size:25px;line-height:1.05;margin:8px 0}.hero p{color:#a8bdb6;font-size:12px;margin:0;max-width:75%}
.sectionhead{display:flex;justify-content:space-between;align-items:center;margin:19px 2px 10px}.sectionhead h2{font-size:13px;letter-spacing:1.4px;margin:0}.muted{color:var(--muted);font-size:11px}
.card{background:linear-gradient(145deg,#142128,#0e171d);border:1px solid #25403e;border-radius:16px;padding:13px;margin-bottom:11px;box-shadow:0 8px 22px #0003}
.gpu{display:grid;grid-template-columns:112px 1fr;gap:11px;align-items:center}.gpu svg{width:100%;filter:drop-shadow(0 5px 8px #0008)}.gpu h3{font-size:14px;margin:0 0 4px}.rate{color:var(--green);font-weight:900;font-size:12px}.bar{height:7px;background:#26343b;border-radius:10px;overflow:hidden;margin:8px 0}.bar span{display:block;height:100%;background:linear-gradient(90deg,var(--green),var(--cyan));border-radius:10px}
.row{display:flex;align-items:center;justify-content:space-between;gap:8px}.btn{border:0;border-radius:12px;padding:11px 13px;background:linear-gradient(100deg,#20d879,#0fae70);color:#03130d;font-weight:900;font-size:12px;cursor:pointer}.btn.gold{background:linear-gradient(100deg,#ffd15b,#f39a25)}.btn.ghost{background:#17272b;border:1px solid #31504a;color:#c7ddd4}.btn:active{transform:scale(.98)}.btn:disabled{opacity:.35;cursor:not-allowed}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:9px}.item{background:#111e24;border:1px solid #29423e;border-radius:14px;padding:11px;text-align:center;min-width:0}.item b{display:block;font-size:12px;margin:5px 0}.item small{color:var(--muted);font-size:10px;display:block;line-height:1.4}.item .btn{width:100%;margin-top:9px;padding:9px 5px;font-size:11px}
.gpu-art{width:100%;max-width:130px;height:auto}.gpu-card{margin-bottom:10px}.gpu-card.locked{opacity:.57}.gpu-card.selected{border-color:var(--green);box-shadow:0 0 0 1px #25e58a44,0 8px 24px #0005}
.badge{font-size:9px;font-weight:900;padding:4px 7px;border-radius:20px;background:#183c30;color:var(--green);white-space:nowrap}.badge.lock{background:#342a19;color:var(--gold)}
.notice{padding:11px;border:1px solid #2a4d40;border-radius:12px;background:#10251e;color:#a8d9c0;font-size:11px;line-height:1.45;margin-top:10px}
.big{font-size:23px;font-weight:950;color:var(--green)}.center{text-align:center}.mutedline{color:var(--muted);font-size:10px;line-height:1.4}.reward{display:flex;gap:10px;align-items:center}.reward .grow{flex:1}
nav{position:fixed;z-index:10;bottom:0;left:0;right:0;background:#0b1218f5;border-top:1px solid #29413e;display:grid;grid-template-columns:repeat(7,1fr);padding:7px 2px max(8px,env(safe-area-inset-bottom));backdrop-filter:blur(14px)}
nav button{background:none;border:0;color:#70817f;font-size:9px;font-weight:800;padding:4px 0;display:flex;flex-direction:column;align-items:center;gap:3px}nav button span{font-size:19px}nav button.active{color:var(--gold)}nav button.active span{filter:drop-shadow(0 0 7px #ffbd43)}
@media(min-width:600px){main{padding-top:22px}.gpu{grid-template-columns:145px 1fr}.grid2{grid-template-columns:repeat(3,1fr)}}
</style>
</head>
<body>
<header>
 <div class="brand"><div class="logo">♛ CRYPTO <span>EMPIRE</span></div><div class="rank">★ RANK <b id="rating">120</b></div></div>
 <div class="stats">
  <div class="stat"><small>МОНЕТЫ</small><b id="coins">25 000</b><i>🪙</i></div>
  <div class="stat"><small>TON</small><b id="ton">0.00</b><i>💎</i></div>
  <div class="stat"><small>ЭНЕРГИЯ</small><b id="energy">100/100</b><i>⚡</i></div>
 </div>
</header>
<main id="app"></main>
<nav id="nav">
 <button class="active" data-tab="farm"><span>⌁</span>ФЕРМА</button>
 <button data-tab="store"><span>▣</span>МАГАЗИН</button>
 <button data-tab="earn"><span>▶</span>ЗАРАБОТОК</button>
 <button data-tab="friends"><span>♧</span>ДРУЗЬЯ</button>
 <button data-tab="clan"><span>⬡</span>КЛАН</button>
 <button data-tab="wallet"><span>▤</span>КОШЕЛЁК</button>
 <button data-tab="tour"><span>♜</span>ТУРНИР</button>
</nav>
<script>
'use strict';
const SAVE_KEY='cryptoEmpireDemo_v2';
const GPU_NAMES=['NEON RTX','CYBER FORCE','VORTEX X','PHANTOM CORE','TITAN G-1','NOVA RTX','QUANTUM X','DARK MATTER','HYPERION','ORBITAL PRO','APEX TITAN','VOID ENGINE','INFINITY X','SINGULARITY','EMPIRE ULTIMATE'];
const GPU_HUES=[155,175,195,215,235,255,275,295,315,335,15,35,55,75,145];
const BASE_RATES=[12,28,52,90,145,220,320,455,630,850,1120,1450,1850,2350,3000];
const MAX_LEVEL=100, UNLOCK_LEVEL=50, ENERGY_REGEN_MS=60000, AD_COOLDOWN_MS=15*60*1000;
const freshState=()=>({coins:25000,ton:0,energy:100,maxEnergy:100,ads:0,chests:0,selected:0,levels:Array(15).fill(1),lastEnergyAt:Date.now(),lastAdAt:0,dailyKey:new Date().toISOString().slice(0,10),dailyClaimed:false});
let state=loadState();
function loadState(){try{const s=JSON.parse(localStorage.getItem(SAVE_KEY));if(s&&Array.isArray(s.levels)&&s.levels.length===15)return {...freshState(),...s};}catch(e){}return freshState();}
function save(){localStorage.setItem(SAVE_KEY,JSON.stringify(state));}
const fmt=n=>Math.floor(n).toLocaleString('ru-RU');
const levelOf=i=>state.levels[i]||1;
const isUnlocked=i=>i===0||levelOf(i-1)>=UNLOCK_LEVEL;
const income=i=>BASE_RATES[i]*Math.pow(1.085,levelOf(i)-1);
const totalIncome=()=>state.levels.reduce((sum,l,i)=>sum+(isUnlocked(i)?income(i):0),0);
const upgradeCost=i=>Math.min(30,5+Math.floor((levelOf(i)-1)/5));
function gpuSVG(hue=155,idx=0){const fanCount=idx%3===0?2:(idx%3===1?3:2);const fans=Array.from({length:fanCount},(_,j)=>{const x=105+j*48;return `<circle cx="${x}" cy="61" r="20" fill="#09141a" stroke="hsl(${hue},90%,55%)" stroke-width="3"/><circle cx="${x}" cy="61" r="4" fill="#9dfbe0"/>${[0,60,120,180,240,300].map(a=>`<path d="M${x} 44 Q${x+12} 48 ${x+6} 58 Q${x-3} 55 ${x} 44" fill="hsl(${hue},48%,42%)" transform="rotate(${a} ${x} 61)"/>`).join('')}`}).join('');
return `<svg class="gpu-art" viewBox="0 0 240 125" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="body${idx}" x2="1" y2="1"><stop stop-color="#263d4a"/><stop offset="1" stop-color="#0a1119"/></linearGradient></defs><path d="M10 18H220L232 30V104H10Z" fill="url(#body${idx})" stroke="hsl(${hue},90%,55%)" stroke-width="4"/><path d="M20 27H211V95H20Z" fill="#101c24" stroke="#42615f"/><rect x="28" y="36" width="43" height="47" rx="4" fill="#162d38" stroke="hsl(${hue},90%,55%)" stroke-width="2"/><text x="49" y="57" fill="#b4e9df" text-anchor="middle" font-size="9">GPU</text><text x="49" y="69" fill="#68b7a4" text-anchor="middle" font-size="7">CORE</text>${fans}<path d="M22 108H218" stroke="hsl(${hue},70%,45%)" stroke-width="4"/></svg>`;}
function regenEnergy(){const now=Date.now(),elapsed=Math.max(0,now-(state.lastEnergyAt||now)),ticks=Math.floor(elapsed/ENERGY_REGEN_MS);if(ticks>0){state.energy=Math.min(state.maxEnergy,state.energy+ticks);state.lastEnergyAt=(state.lastEnergyAt||now)+ticks*ENERGY_REGEN_MS;save();}}
function updateHeader(){document.getElementById('coins').textContent=fmt(state.coins);document.getElementById('ton').textContent=Number(state.ton).toFixed(2);document.getElementById('energy').textContent=fmt(state.energy)+'/'+fmt(state.maxEnergy);document.getElementById('rating').textContent=fmt(Math.floor(totalIncome()*10+state.levels.reduce((a,b)=>a+b,0)*120));}
function card(title,body){return `<div class="card"><div class="sectionhead" style="margin:0 0 10px"><h2>${title}</h2></div>${body}</div>`;}
function render(tab='farm'){regenEnergy();document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));let out='';
if(tab==='farm'){
 const i=state.selected,l=levelOf(i),open=isUnlocked(i),cost=upgradeCost(i),nextRate=income(i+0),progress=l;
 out=`<div class="hero"><div class="eyebrow">WELCOME TO YOUR EMPIRE</div><h1>Твоя ферма<br>работает на тебя</h1><p>Прокачивай 15 GPU, накапливай энергию и увеличивай добычу монет.</p></div>
 <div class="sectionhead"><h2>МОЩНОСТЬ МАЙНИНГА</h2><span class="muted">15 видеокарт · ${fmt(totalIncome())}/сек</span></div>
 ${card('ЭНЕРГИЯ',`<div class="row"><b>⚡ ${fmt(state.energy)} / ${fmt(state.maxEnergy)}</b><span class="muted">+1 каждые 60 сек.</span></div><div class="bar"><span style="width:${state.energy/state.maxEnergy*100}%"></span></div><div class="row"><button class="btn ghost" onclick="buyEnergy()">Купить +50 · 3 000 🪙</button><button class="btn gold" onclick="showAdInfo()">▶ Энергия за рекламу</button></div><div class="mutedline" style="margin-top:8px">Рекламная награда начисляется только после подтверждённого просмотра рекламной сетью.</div>`)}
 <div class="sectionhead"><h2>ВЫБРАННАЯ ВИДЕОКАРТА</h2><span class="muted">${i+1}/15</span></div>
 ${card(`GPU ${String(i+1).padStart(2,'0')} · ${GPU_NAMES[i]}`,`<div class="gpu">${gpuSVG(GPU_HUES[i],i)}<div><h3>Уровень ${l} / 100</h3><div class="rate">+${fmt(income(i))} монет / сек</div><div class="bar"><span style="width:${l}%"></span></div><div class="muted">Следующий уровень: ${cost} ⚡</div><div class="mutedline">Доход растёт на 8,5% за каждый уровень.</div></div></div><div class="row" style="margin-top:12px"><button class="btn" onclick="collectMine(${i})">⚡ Собрать доход</button><button class="btn gold" onclick="upgradeGPU(${i})" ${l>=100?'disabled':''}>Улучшить · ${cost} ⚡</button></div>${l>=50&&i<14?'<div class="notice">Следующая видеокарта разблокирована!</div>':''}`)}
 <div class="sectionhead"><h2>КАТАЛОГ ВИДЕОКАРТ</h2><span class="muted">50 уровень для открытия следующей</span></div>
 ${GPU_NAMES.map((name,j)=>{const unlocked=isUnlocked(j),lv=levelOf(j);return `<div class="card gpu-card ${unlocked?'':'locked'} ${j===i?'selected':''}"><div class="row"><b>GPU ${String(j+1).padStart(2,'0')} · ${name}</b><span class="badge ${unlocked?'':'lock'}">${unlocked?'ОТКРЫТА':'ЗАКРЫТА'}</span></div><div class="gpu"><div>${gpuSVG(GPU_HUES[j],j)}</div><div><div class="row"><b>Уровень ${unlocked?lv:0}/100</b><span class="muted">${unlocked?'':'🔒'}</span></div><div class="bar"><span style="width:${unlocked?lv:0}%"></span></div><div class="rate">${unlocked?'+'+fmt(income(j))+' монет/сек':'Откроется на 50 уровне предыдущей карты'}</div><button class="btn ghost" style="margin-top:8px;width:100%" ${unlocked?'':'disabled'} onclick="selectGPU(${j})">${j===i?'Выбрана':'Выбрать карту'}</button></div></div></div>`}).join('')}
 <div class="notice">⚙️ Это демонстрационный прототип: прогресс хранится в браузере. Для реального заработка, рекламы, защиты от накрутки и TON-выплат нужен сервер.</div>`;
}
if(tab==='store'){out=`<div class="hero"><div class="eyebrow">EMPIRE MARKET</div><h1>Магазин империи</h1><p>Пополняй энергию и ускоряй развитие фермы.</p></div><div class="grid2"><div class="item"><div style="font-size:38px">⚡</div><b>+50 энергии</b><small>Стоимость: 3 000 монет</small><button class="btn gold" onclick="buyEnergy()">Купить</button></div><div class="item"><div style="font-size:38px">🔋</div><b>+50 к лимиту</b><small>Стоимость: 20 000 монет</small><button class="btn" onclick="buyCapacity()">Купить</button></div></div><div class="notice">Улучшение видеокарт оплачивается энергией, а не монетами.</div>`;}
if(tab==='earn'){out=`<div class="hero"><div class="eyebrow">DAILY QUESTS</div><h1>Задания и реклама</h1><p>Для участия в системе сундуков требуется минимум 15 подтверждённых рекламных просмотров в день.</p></div>${card('ЕЖЕДНЕВНАЯ РЕКЛАМА',`<div class="row"><b>Просмотры сегодня</b><div class="big">${state.ads}/15</div></div><div class="bar"><span style="width:${Math.min(100,state.ads/15*100)}%"></span></div><button class="btn gold" style="width:100%" onclick="showAdInfo()">▶ Посмотреть рекламу</button><div class="notice">Реальный счётчик увеличивается только после callback от подключённой rewarded-рекламы. Сейчас рекламный провайдер не подключён, поэтому кнопка не выдаёт фиктивные просмотры.</div>`)}${card('ЕЖЕДНЕВНЫЙ БОНУС',`<div class="row"><div><b>Бонус за вход</b><div class="muted">1 000 игровых монет раз в день</div></div><button class="btn" onclick="daily()">Получить</button></div>`)}`;}
if(tab==='friends'){out=`<div class="hero"><div class="eyebrow">EMPIRE ALLIANCE</div><h1>Приглашай союзников</h1><p>Развивайте империю вместе. Реферальные бонусы подключаются через Telegram-бота.</p></div>${card('ТВОЯ РЕФЕРАЛЬНАЯ ССЫЛКА',`<div class="muted">Ссылка появится после подключения Telegram Bot API.</div>`)}`;}
if(tab==='clan'){out=`<div class="hero"><div class="eyebrow">EMPIRE GUILD</div><h1>Кланы и союзы</h1><p>Объединяйся с игроками и поднимай рейтинг.</p></div>${card('ТВОЙ КЛАН',`<div class="center" style="padding:20px"><div style="font-size:45px">🛡️</div><b>Ты пока без клана</b><p class="muted">Клановая система будет подключена отдельно.</p></div>`)}`;}
if(tab==='wallet'){out=`<div class="hero"><div class="eyebrow">EMPIRE VAULT</div><h1>Сундуки и награды</h1><p>Содержимое сундуков: энергия, игровые монеты или шанс получить TON.</p></div>${card('ДОСТУП К СУНДУКАМ',`<div class="row"><b>Рекламный допуск</b><b class="${state.ads>=15?'rate':''}">${state.ads}/15</b></div><div class="bar"><span style="width:${Math.min(100,state.ads/15*100)}%"></span></div><div class="notice">Нужно 15 подтверждённых рекламных просмотров за день. TON доступен только в сундуках; прямого вывода TON за рекламу или майнинг нет.</div>`)}<div class="notice">Стоимость и вероятности сундуков нужно окончательно утвердить до подключения реальных выплат. В этой версии покупка сундуков отключена.</div>`;}
if(tab==='tour'){out=`<div class="hero"><div class="eyebrow">EMPIRE CHAMPIONSHIP</div><h1>Турнир империи</h1><p>Соревнуйся по мощности своей фермы.</p></div>${card('ТВОЙ РЕЙТИНГ',`<div class="big">${fmt(Math.floor(totalIncome()*10))}</div><div class="muted">Демонстрационный рейтинг по мощности GPU.</div>`)}`;}
document.getElementById('app').innerHTML=out;updateHeader();save();}
function selectGPU(i){if(!isUnlocked(i))return;state.selected=i;render('farm');}
function upgradeGPU(i){if(!isUnlocked(i))return;const l=levelOf(i);if(l>=MAX_LEVEL){alert('Достигнут максимальный уровень');return;}const cost=upgradeCost(i);regenEnergy();if(state.energy<cost){alert('Недостаточно энергии. Подожди восстановления или пополни запас.');return;}state.energy-=cost;state.levels[i]++;state.selected=i;save();render('farm');}
function collectMine(i){if(!isUnlocked(i))return;const reward=Math.floor(income(i)*10);state.coins+=reward;save();updateHeader();alert('Начислено '+fmt(reward)+' игровых монет.');}
function buyEnergy(){if(state.coins<3000){alert('Недостаточно монет');return;}if(state.energy>=state.maxEnergy){alert('Энергия уже заполнена');return;}state.coins-=3000;state.energy=Math.min(state.maxEnergy,state.energy+50);save();render('farm');}
function buyCapacity(){if(state.coins<20000){alert('Недостаточно монет');return;}state.coins-=20000;state.maxEnergy+=50;save();render('store');}
function showAdInfo(){const left=Math.max(0,AD_COOLDOWN_MS-(Date.now()-state.lastAdAt));if(left>0){alert('Следующая рекламная награда будет доступна через '+Math.ceil(left/60000)+' мин.');return;}alert('Рекламная сеть ещё не подключена. Чтобы начислять энергию и учитывать 15 просмотров, подключи rewarded-ad провайдера и серверную проверку callback.');}
function daily(){const today=new Date().toISOString().slice(0,10);if(state.dailyKey!==today){state.dailyKey=today;state.dailyClaimed=false;state.ads=0;}if(state.dailyClaimed){alert('Ежедневный бонус уже получен');return;}state.dailyClaimed=true;state.coins+=1000;save();render('earn');}
setInterval(()=>{const before=state.energy;regenEnergy();if(state.energy!==before){updateHeader();save();}},10000);
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>render(b.dataset.tab)));
if(window.Telegram?.WebApp){Telegram.WebApp.ready();Telegram.WebApp.expand();}
render();
</script>
</body>
</html>
