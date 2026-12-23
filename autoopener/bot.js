(function(){
const $=s=>document.querySelector(s),fmt=n=>Math.round(Number(n)||0).toLocaleString();
let client=null,user=null,data=null,running=false,runStats={opened:0,cards:0,profit:0},history=[];
const config=window.SUPABASE_CONFIG;
function emailOf(n){return n.trim().toLowerCase().replace(/ /g,'_')+'@crimsonvault.game'}
function wait(ms){return new Promise(r=>setTimeout(r,ms))}
function say(s){$('#status').textContent=s}
function updateStats(){$('#coins').textContent=fmt(data?.coins);$('#opened').textContent=fmt(runStats.opened);$('#cardsOpened').textContent=fmt(runStats.cards);$('#profit').textContent=(runStats.profit>=0?'+':'')+fmt(runStats.profit);$('#profit').style.color=runStats.profit>=0?'#72d89a':'#ff8293'}
function cardValue(id){return sellValue(id)}
function feedCard(id,value,sold){const ri=cardRar(id),r=RARS[ri],el=document.createElement('div');el.className='pull';el.innerHTML='<div class="orb" style="--rar:'+r.c+'">✦</div><div><strong></strong><small></small></div><div class="value"></div>';el.querySelector('strong').textContent=cardName(id);el.querySelector('small').textContent=r.k+' · #'+(id+1);el.querySelector('.value').textContent=(sold?'+':'Est. ')+fmt(value)+(sold?' coins':' value');$('#feed').prepend(el)}
async function connect(name,pw){const {data:auth,error}=await client.auth.signInWithPassword({email:emailOf(name),password:pw});if(error)throw new Error('Wrong username or password.');user=auth.user;
 const [{data:profile,error:pe},{data:row,error:de},{data:cfg,error:ce}]=await Promise.all([
 client.from('profiles').select('name').eq('id',user.id).single(),
 client.from('player_data').select('data').eq('id',user.id).single(),
 client.from('config').select('key,value').eq('key','custom').maybeSingle()
 ]);
 if(pe)throw pe;if(de)throw de;if(ce)throw ce;if(!row?.data)throw new Error('Your Crimson Vault save was not found.');
 if(cfg?.value){CUS.cards=cfg.value.cards||[];CUS.packs=cfg.value.packs||{};CUS.set=Object.assign(CUS.set,cfg.value.set||{});applyCustom()}
 data=row.data;ensure(data);data.packs=data.packs||{};data.inv=data.inv||{};data.printed=data.printed||{};
 ME={key:user.id,rec:{name:profile.name,data}};
 // Process pending admin gifts/updates exactly like the main Crimson Vault client.
 const {data:pending,error:ie}=await client.from('inbox').select('id,msg').eq('user_id',user.id).order('id');
 if(ie)throw new Error('Could not load pending account updates: '+ie.message);
 if(pending?.length){
  for(const item of pending){
   const m=item.msg||{};
   if(m.t==='coins')data.coins=Math.max(0,(Number(data.coins)||0)+(Number(m.n)||0));
   else if(m.t==='pack'&&PACKS[m.p])addPack(m.p,Number(m.n)||1);
   else if(m.t==='card'&&Number.isInteger(Number(m.id))&&Number(m.id)>=0&&Number(m.id)<TOTALC())addCard(Number(m.id),Number(m.n)||1);
   else if(m.t==='reset'){const drops=data.drops;ME.rec.data=newData();ME.rec.data.drops=drops||{};data=ME.rec.data}
  }
  const {error:delError}=await client.from('inbox').delete().in('id',pending.map(x=>x.id));
  if(delError)throw new Error('Your updates were applied but could not clear the inbox: '+delError.message);
  const {error:saveError}=await client.from('player_data').upsert({id:user.id,data,updated_at:new Date().toISOString()});
  if(saveError)throw new Error('Could not save your updated packs: '+saveError.message);
 }
 const {data:events}=await client.from('config').select('value').eq('key','events').maybeSingle();
 if(events?.value&&typeof events.value==='object'){window.EVS=events.value}
 $('#accountName').textContent=profile.name;$('#loginPanel').hidden=true;$('#botPanel').hidden=false;refreshPacks();updateStats();
}
function refreshPacks(){const sel=$('#packType'),old=sel.value;sel.innerHTML='';Object.keys(PACKS).forEach(t=>{if(PACKS[t].event&&!(data.packs?.[t]>0))return;const o=document.createElement('option');o.value=t;o.textContent=t+' · '+fmt(data.packs?.[t]||0)+' owned · '+fmt(packPrice(t))+' coins';sel.append(o)});if(old&&PACKS[old])sel.value=old;if(!sel.value&&sel.options.length)sel.selectedIndex=0;$('#start').disabled=sel.options.length===0}
async function saveAccount(){const {error}=await client.from('player_data').upsert({id:user.id,data,updated_at:new Date().toISOString()});if(error)throw error;
 const all={};for(const [id,count] of Object.entries(data.inv||{}))all[id]=count;for(const [id,count] of Object.entries(data.printed||{}))all[id]=(all[id]||0)+count;
 let val=0,best=-1,bid=0;for(const [id0,count] of Object.entries(all)){const id=+id0,ri=cardRar(id);val+=RARS[ri].sell*count;if(ri>best||(ri===best&&id<bid)){best=ri;bid=id}}
 const {error:se}=await client.from('profiles').update({val,uniq:Object.keys(all).length,opened:data.opened||0,best,bid,updated_at:new Date().toISOString()}).eq('id',user.id);if(se)throw se;
}
async function run(){if(running)return;const type=$('#packType').value,limit=$('#quantity').value==='all'?Infinity:Number($('#quantity').value),delay=Number($('#speed').value),autoBuy=$('#autoBuy').checked,autoSell=$('#autoSell').checked;
 if(!type||!PACKS[type]){say('Choose a pack type first.');return}
 const price=packPrice(type),owned=data.packs?.[type]||0;
 if(owned<1&&(!autoBuy||data.coins<price)){say('You do not have this pack or enough Vault Coins to buy one.');return}
 running=true;$('#start').disabled=true;$('#stop').disabled=false;runStats={opened:0,cards:0,profit:0};updateStats();$('#feed').innerHTML='';
 say('Bot started. Opening every '+type+' pack you can afford…');
 try{
  while(running&&runStats.opened<limit){
   const hasOwned=(data.packs?.[type]||0)>0;
   if(!hasOwned){if(!autoBuy||data.coins<price)break;data.coins-=price}
   else addPack(type,-1);
   data.opened=(data.opened||0)+1;
   const pulls=[];for(let j=0;j<PACK_SIZE;j++)pulls.push(rollCard(type,data.luck||0));
   let earned=0,packValue=0;
   for(const id of pulls){const value=cardValue(id);packValue+=value;data.stats=data.stats||{best:0};data.stats.best=Math.max(data.stats.best||0,cardRar(id));
    if(autoSell){data.coins=(data.coins||0)+value;data.sold=(data.sold||0)+1;earned+=value}
    else addCard(id,1);
    feedCard(id,value,autoSell);
   }
   runStats.opened++;runStats.cards+=PACK_SIZE;runStats.profit+=packValue-price;updateStats();
   $('#progressBar').style.width=Number.isFinite(limit)?(runStats.opened/limit*100)+'%':'100%';
   say('Opened '+fmt(runStats.opened)+' packs · '+fmt(runStats.cards)+' cards · '+(autoSell?'+'+fmt(earned)+' Vault Coins earned':'cards saved to inventory'));
   await saveAccount();refreshPacks();
   if(running&&runStats.opened<limit)await wait(delay);
  }
  say(running?'All done — no more '+type+' packs are affordable. Your progress is saved.':'Bot stopped. Completed packs were saved.');
 }catch(e){say('Stopped: '+(e.message||'Could not save your account.'));console.error(e)}
 finally{running=false;$('#start').disabled=false;$('#stop').disabled=true;updateStats();refreshPacks()}
}
async function boot(){if(!config?.url||!config?.anonKey){$('#loginError').textContent='Supabase configuration is missing.';return}
 const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');client=createClient(config.url,config.anonKey);
 $('#loginForm').addEventListener('submit',async e=>{e.preventDefault();$('#loginError').textContent='';const b=e.submitter;b.disabled=true;try{await connect($('#username').value,$('#password').value)}catch(err){$('#loginError').textContent=err.message||'Could not connect.';await client.auth.signOut()}finally{b.disabled=false}});
 $('#start').type='button';$('#start').onclick=async()=>{if(running)return;$('#start').disabled=true;say('Starting bot…');try{await run()}catch(err){console.error(err);say('Could not start: '+(err?.message||String(err)));running=false;$('#start').disabled=false;$('#stop').disabled=true}};$('#stop').type='button';$('#stop').onclick=()=>{running=false;say('Stopping after the current pack…')};$('#clear').onclick=()=>{$('#feed').innerHTML='<div class="empty">Feed cleared. Your account history is unchanged.</div>'};
 $('#logout').onclick=async()=>{running=false;await client.auth.signOut();location.reload()};
}
boot().catch(e=>{$('#loginError').textContent=e.message||'Could not load the bot.'});
})();