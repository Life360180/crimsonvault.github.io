(function(){
const $=s=>document.querySelector(s),fmt=n=>Math.round(Number(n)||0).toLocaleString();
let client=null,user=null,data=null,running=false,runStats={opened:0,profit:0},history=[];
const config=window.SUPABASE_CONFIG;
function emailOf(n){return n.trim().toLowerCase().replace(/ /g,'_')+'@crimsonvault.game'}
function wait(ms){return new Promise(r=>setTimeout(r,ms))}
function say(s){$('#status').textContent=s}
function updateStats(){$('#coins').textContent=fmt(data?.coins);$('#opened').textContent=fmt(runStats.opened);$('#profit').textContent=(runStats.profit>=0?'+':'')+fmt(runStats.profit);$('#profit').style.color=runStats.profit>=0?'#72d89a':'#ff8293'}
function cardValue(id){return sellValue(id)}
function feedCard(id,value,sold){const ri=cardRar(id),r=RARS[ri],el=document.createElement('div');el.className='pull';el.innerHTML='<div class="orb" style="--rar:'+r.c+'">✦</div><div><strong></strong><small></small></div><div class="value"></div>';el.querySelector('strong').textContent=cardName(id);el.querySelector('small').textContent=r.k+' · #'+(id+1);el.querySelector('.value').textContent=(sold?'+':'Est. ')+fmt(value)+(sold?' coins':' value');$('#feed').prepend(el)}
async function connect(name,pw){const {data:auth,error}=await client.auth.signInWithPassword({email:emailOf(name),password:pw});if(error)throw new Error('Wrong username or password.');user=auth.user;
 const [{data:profile,error:pe},{data:row,error:de},{data:cfg,error:ce}]=await Promise.all([
 client.from('profiles').select('name').eq('id',user.id).single(),
 client.from('player_data').select('data').eq('id',user.id).single(),
 client.from('config').select('key,value').eq('key','custom').maybeSingle()
 ]);
 if(pe)throw pe;if(de)throw de;if(ce)throw ce;if(!row?.data)throw new Error('Your Crimson Vault save was not found.');
 data=row.data;ensure(data);ME={key:user.id,rec:{name:profile.name,data}};
 if(cfg?.value){CUS.cards=cfg.value.cards||[];CUS.packs=cfg.value.packs||{};CUS.set=Object.assign(CUS.set,cfg.value.set||{});applyCustom()}
 const {data:events}=await client.from('config').select('value').eq('key','events').maybeSingle();
 if(events?.value&&typeof events.value==='object'){window.EVS=events.value}
 $('#accountName').textContent=profile.name;$('#loginPanel').hidden=true;$('#botPanel').hidden=false;refreshPacks();updateStats();
}
function refreshPacks(){const sel=$('#packType');sel.innerHTML='';Object.keys(PACKS).forEach(t=>{if((data.packs?.[t]||0)>0){const o=document.createElement('option');o.value=t;o.textContent=t+' · '+data.packs[t]+' owned';sel.append(o)}});if(!sel.options.length){const o=document.createElement('option');o.textContent='No packs owned';o.value='';sel.append(o);$('#start').disabled=true}else $('#start').disabled=false}
async function saveAccount(){const {error}=await client.from('player_data').upsert({id:user.id,data,updated_at:new Date().toISOString()});if(error)throw error;
 const all={};for(const [id,count] of Object.entries(data.inv||{}))all[id]=count;for(const [id,count] of Object.entries(data.printed||{}))all[id]=(all[id]||0)+count;
 let val=0,best=-1,bid=0;for(const [id0,count] of Object.entries(all)){const id=+id0,ri=cardRar(id);val+=RARS[ri].sell*count;if(ri>best||(ri===best&&id<bid)){best=ri;bid=id}}
 const {error:se}=await client.from('profiles').update({val,uniq:Object.keys(all).length,opened:data.opened||0,best,bid,updated_at:new Date().toISOString()}).eq('id',user.id);if(se)throw se;
}
async function run(){if(running)return;const type=$('#packType').value,count=Math.max(1,Math.min(100,Number($('#quantity').value)||1)),delay=Number($('#speed').value),mode=document.querySelector('input[name="mode"]:checked').value;
 if(!type||!(data.packs?.[type]>0)){say('You do not own that pack.');return}
 running=true;$('#start').disabled=true;$('#stop').disabled=false;runStats={opened:0,profit:0};updateStats();$('#feed').innerHTML='';
 const goal=Math.min(count,data.packs[type]);say('Bot started. Opening '+goal+' '+type+' packs…');
 try{
  for(let p=0;p<goal&&running;p++){
   if(!(data.packs[type]>0))break;
   addPack(type,-1);data.opened=(data.opened||0)+1;
   const pulls=[];for(let j=0;j<PACK_SIZE;j++)pulls.push(rollCard(type,data.luck||0));
   let earned=0,packValue=0;
   for(const id of pulls){const value=cardValue(id);packValue+=value;data.stats=data.stats||{best:0};data.stats.best=Math.max(data.stats.best||0,cardRar(id));
    if(mode==='sell'){data.coins=(data.coins||0)+value;data.sold=(data.sold||0)+1;earned+=value}
    else addCard(id,1);
    feedCard(id,value,mode==='sell');
   }
   runStats.opened++;runStats.profit+=packValue-packPrice(type);updateStats();
   $('#progressBar').style.width=(runStats.opened/goal*100)+'%';
   say('Pack '+runStats.opened+' of '+goal+' opened · '+(mode==='sell'?'+'+fmt(earned)+' Vault Coins':'Cards added to inventory'));
   await saveAccount();
   refreshPacks();
   if(p+1<goal&&running)await wait(delay);
  }
  say(running?'Run complete. Your account has been updated.':'Bot stopped. Completed packs were saved.');
 }catch(e){say('Stopped: '+(e.message||'Could not save your account.'));console.error(e)}
 finally{running=false;$('#start').disabled=!$('#packType').value||!(data.packs?.[$('#packType').value]>0);$('#stop').disabled=true;updateStats();refreshPacks()}
}
async function boot(){if(!config?.url||!config?.anonKey){$('#loginError').textContent='Supabase configuration is missing.';return}
 const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');client=createClient(config.url,config.anonKey);
 $('#loginForm').addEventListener('submit',async e=>{e.preventDefault();$('#loginError').textContent='';const b=e.submitter;b.disabled=true;try{await connect($('#username').value,$('#password').value)}catch(err){$('#loginError').textContent=err.message||'Could not connect.';await client.auth.signOut()}finally{b.disabled=false}});
 $('#start').onclick=run;$('#stop').onclick=()=>{running=false;say('Stopping after the current pack…')};$('#clear').onclick=()=>{$('#feed').innerHTML='<div class="empty">Feed cleared. Your account history is unchanged.</div>'};
 $('#logout').onclick=async()=>{running=false;await client.auth.signOut();location.reload()};
}
boot().catch(e=>{$('#loginError').textContent=e.message||'Could not load the bot.'});
})();