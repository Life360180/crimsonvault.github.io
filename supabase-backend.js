/* Online mode: Supabase auth, saves, shared events, leaderboard, admin inbox.
   Only active when supabase-config.js defines window.SUPABASE_CONFIG = {url, anonKey}. */
(function(){
  const CFG=window.SUPABASE_CONFIG;
  if(!CFG||!window.__sbResolve)return;
  const CDN='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  let CL=null,uid=null,saveT=null,dirty=false,saving=null,chan=null,poll=null,cfgSeen={},currentName='',banPoll=null;
  const emailOf=n=>n.trim().toLowerCase().replace(/ /g,'_')+'@crimsonvault.game';
  const NAME_RE=/^[a-z0-9_ ]{2,20}$/;
  const loadLib=()=>new Promise((ok,no)=>{if(window.supabase)return ok();const s=document.createElement('script');s.src=CDN;s.onload=ok;s.onerror=()=>no(new Error('Could not load Supabase'));document.head.appendChild(s)});
  /* ---- applying shared config and gifts ---- */
  function gift(k,n){const d=D();
    if(k==='gift'){addPack('Obsidian',n);return n+' Obsidian pack(s)'}
    if(k==='shower'){d.coins+=1000*n;return fmt(1000*n)+' coins'}
    if(k==='hacker'){addPack('Hacker',n);return n+' Hacker pack(s)'}
    if(k==='admincard'){for(let i=0;i<n;i++)addCard(ADMIN_IDS[Math.floor(Math.random()*10)]);noteCard(ADMIN_IDS[0]);return n+' Admin card(s)'}
    return ''}
  function applyDrops(v,silent){if(!ME)return;const d=D();d.drops=d.drops||{};let got=[];
    for(const [k,n] of Object.entries(v||{})){const seen=d.drops[k]||0;if(n>seen){if(!silent){const t=gift(k,n-seen);if(t)got.push(t)}d.drops[k]=n}}
    if(got.length||silent){save()}
    if(got.length){toast('Gift from the admins: '+got.join(', '),'gift-open');coinBar();if(view==='packs'||view==='inv')render()}}
  function applyConfig(key,v){
    if(!v)return;
    if(key==='events'){EVS=v.active?v:{active:{},banner:''};evTick()}
    else if(key==='custom'){CUS.cards=v.cards||[];CUS.packs=v.packs||{};CUS.set=Object.assign({luck:0,sellMult:1,priceMult:1,dailyMult:1},v.set||{});applyCustom();if(ME&&(view==='packs'||view==='inv'))render()}
    else if(key==='drops')applyDrops(v,false);else if(key==='announcement'){window.CV_ANNOUNCEMENT=v;const bar=document.getElementById('banner');if(bar){bar.hidden=!v.active||!v.message;bar.querySelector('span').textContent=v.message||'';bar.dataset.type=v.type||'info'}}}
  async function loadConfig(){const {data}=await CL.from('config').select('key,value');const m={};(data||[]).forEach(r=>m[r.key]=r.value);return m}
  /* ---- admin inbox: player-management actions land here and are applied by the player's own client ---- */
  function applyMsg(m){const d=D();
    if(m.t==='coins')d.coins=Math.max(0,d.coins+(+m.n||0));
    else if(m.t==='pack'&&PACKS[m.p])addPack(m.p,+m.n||1);
    else if(m.t==='card'&&m.id>=0&&m.id<TOTALC())addCard(m.id,+m.n||1);
    else if(m.t==='reset'){const dr=d.drops;ME.rec.data=newData();ME.rec.data.drops=dr}}
  async function drainInbox(){const {data}=await CL.from('inbox').select('id,msg').eq('user_id',uid).order('id');
    if(!data||!data.length)return;data.forEach(r=>applyMsg(r.msg));
    await CL.from('inbox').delete().in('id',data.map(r=>r.id));save();coinBar();toast('An admin updated your account','shield-star');if(view)render()}
  /* ---- account bans ---- */
  async function readActiveBan(){
    const {data,error}=await CL.from('player_bans').select('kind,message,expires_at,created_at').eq('user_id',uid).maybeSingle();
    if(error)throw error;
    if(!data)return null;
    if(data.expires_at&&new Date(data.expires_at).getTime()<=Date.now())return null;
    return data;
  }
  function showBanScreen(ban){
    window.CV_BAN_ACTIVE=true;
    document.getElementById('auth').hidden=true;
    document.getElementById('app').hidden=true;
    let el=document.getElementById('cv-ban-screen');
    if(!el){
      el=document.createElement('section');el.id='cv-ban-screen';
      el.innerHTML='<div class="cv-ban-card"><div class="cv-ban-mark">⛔</div><div class="cv-ban-kicker">CRIMSON VAULT ACCOUNT NOTICE</div><h1>Access restricted</h1><p class="cv-ban-type"></p><p class="cv-ban-message"></p><p class="cv-ban-expiry"></p><div class="cv-ban-foot">This screen will remain until the restriction is removed or expires.</div></div>';
      document.body.appendChild(el);
    }
    el.querySelector('.cv-ban-type').textContent=ban.kind==='permanent'?'Permanent ban':ban.kind==='timeout'?'Account timeout':'Temporary ban';
    el.querySelector('.cv-ban-message').textContent=ban.message||'Your account is currently restricted from Crimson Vault.';
    el.querySelector('.cv-ban-expiry').textContent=ban.expires_at?'Ends: '+new Date(ban.expires_at).toLocaleString():'This restriction does not expire automatically.';
    el.hidden=false;
    if(!banPoll)banPoll=setInterval(async()=>{
      if(!uid)return;
      try{
        const current=await readActiveBan();
        if(!current){
          clearInterval(banPoll);banPoll=null;window.CV_BAN_ACTIVE=false;el.hidden=true;
          await enter(currentName,false);
          if(window.CV_SHOW_APP)window.CV_SHOW_APP();
        }else showBanScreen(current);
      }catch(e){}
    },10000);
  }
  const banStyle=document.createElement('style');
  banStyle.textContent='#cv-ban-screen{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 50% 0%,#5b101b 0%,#17070b 48%,#080507 100%);color:#fff;font-family:Inter,Arial,sans-serif}#cv-ban-screen[hidden]{display:none}.cv-ban-card{width:min(560px,100%);padding:clamp(26px,6vw,52px);text-align:center;border:1px solid #a72b3d;border-radius:22px;background:#10090c;box-shadow:0 25px 100px #000b}.cv-ban-mark{font-size:48px;margin-bottom:12px}.cv-ban-kicker{font-size:11px;letter-spacing:.2em;color:#ffb84d;font-weight:800}.cv-ban-card h1{font-size:clamp(32px,7vw,48px);margin:12px 0}.cv-ban-type{font-weight:800;color:#ff687b}.cv-ban-message{font-size:17px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}.cv-ban-expiry{color:#ffca72;font-size:14px}.cv-ban-foot{border-top:1px solid #ffffff20;padding-top:18px;margin-top:26px;color:#a99da0;font-size:12px}';
  document.head.appendChild(banStyle);
  /* ---- session ---- */
  async function enter(name,isNew){
    currentName=name;
    window.CV_IS_OWNER=uid==='80167ad1-0d8e-4cc2-83c5-e77855951e22';
    const activeBan=await readActiveBan();
    if(activeBan){showBanScreen(activeBan);return false;}
    window.CV_BAN_ACTIVE=false;
    const banEl=document.getElementById('cv-ban-screen');if(banEl)banEl.hidden=true;
    if(banPoll){clearInterval(banPoll);banPoll=null;}
    const {data:ad}=await CL.from('admins').select('id').eq('id',uid).maybeSingle();IS_ADMIN=!!ad;
    let {data:row}=await CL.from('player_data').select('data').eq('id',uid).maybeSingle();
    const cfg=await loadConfig();
    let data=row&&row.data?row.data:newData();ensure(data);
    ME={key:uid,rec:{name,data}};
    window.CV_IS_OWNER=uid==='80167ad1-0d8e-4cc2-83c5-e77855951e22';
    if(!row||isNew){data.drops=Object.assign({},cfg.drops||{}); /* new players do not get old drops */
      await CL.from('player_data').upsert({id:uid,data});await pushScore()}
    applyConfig('events',cfg.events);applyConfig('custom',cfg.custom);applyConfig('announcement',cfg.announcement||{active:false,message:''});
    cfgSeen=cfg;if(row&&!isNew)applyDrops(cfg.drops,false);
    subscribe();await drainInbox().catch(()=>{});
    clearInterval(poll);poll=setInterval(async()=>{try{const ban=await readActiveBan();if(ban){showBanScreen(ban);return}const c=await loadConfig();for(const k of ['events','custom','drops','announcement'])if(JSON.stringify(c[k])!==JSON.stringify(cfgSeen[k]))applyConfig(k,c[k]);cfgSeen=c;await drainInbox()}catch(e){}},15000)}
  function subscribe(){unsub();
    chan=CL.channel('cv-'+uid)
      .on('postgres_changes',{event:'*',schema:'public',table:'config'},p=>{const r=p.new;if(r&&r.key){cfgSeen[r.key]=r.value;applyConfig(r.key,r.value)}})
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'inbox',filter:'user_id=eq.'+uid},()=>drainInbox().catch(()=>{}))
      .subscribe()}
  function unsub(){if(chan){try{CL.removeChannel(chan)}catch(e){}chan=null}}
  async function pushScore(){const s=scoreOf(D());await CL.from('profiles').update({val:s.val,uniq:s.uniq,opened:s.opened,best:s.best,bid:s.bid,updated_at:new Date().toISOString()}).eq('id',uid)}
  async function flush(){
    clearTimeout(saveT);
    if(!dirty||!ME||!uid)return;
    if(saving){try{await saving}catch(e){}if(dirty&&uid)return flush();return}
    const saveUid=uid,snapshot=JSON.parse(JSON.stringify(D()));
    dirty=false;
    saving=(async()=>{
      const {error}=await CL.from('player_data').upsert({id:saveUid,data:snapshot,updated_at:new Date().toISOString()});
      if(error)throw error;
      const s=scoreOf(snapshot);
      const {error:scoreError}=await CL.from('profiles').update({val:s.val,uniq:s.uniq,opened:s.opened,best:s.best,bid:s.bid,updated_at:new Date().toISOString()}).eq('id',saveUid);
      if(scoreError)throw scoreError;
    })();
    let saved=false;
    try{await saving;saved=true}catch(e){dirty=true;console.error('Crimson Vault save failed:',e)}
    finally{saving=null}
    if(saved&&dirty&&uid===saveUid)return flush();
  }
  /* ---- globals used by core.js and ui.js ---- */
  window.sbQueueSave=()=>{dirty=true;clearTimeout(saveT);flush()};
  window.sbFlush=flush;
  window.sbLeave=()=>{unsub();clearInterval(poll);clearTimeout(saveT);dirty=false;uid=null;window.CV_IS_OWNER=false;CL.auth.signOut().catch(()=>{})};
  window.sbSignup=async(name,pw)=>{const key=name.trim().toLowerCase();
    if(!NAME_RE.test(key))return 'Use 2-20 letters, numbers or underscores.';
    if(pw.length<6)return 'Password must be at least 6 characters.';
    const {data,error}=await CL.auth.signUp({email:emailOf(name),password:pw});
    if(error)return /registered|exists/i.test(error.message)?'That username is taken.':error.message;
    if(!data.session)return 'Sign-ups need "Confirm email" switched off in Supabase. See SETUP.md.';
    uid=data.user.id;
    const {error:pe}=await CL.from('profiles').insert({id:uid,name:name.trim()});
    if(pe){await CL.auth.signOut();uid=null;return /duplicate|unique/i.test(pe.message)?'That username is taken.':pe.message}
    await enter(name.trim(),true);return ''};
  window.sbLogin=async(name,pw)=>{
    const {data,error}=await CL.auth.signInWithPassword({email:emailOf(name),password:pw});
    if(error)return 'Wrong username or password.';
    uid=data.user.id;let {data:p,error:pe}=await CL.from('profiles').select('name').eq('id',uid).maybeSingle();
    if(pe){uid=null;return 'Could not load your profile: '+pe.message}
    if(!p){const {error:ie}=await CL.from('profiles').insert({id:uid,name:name.trim()});
      if(ie){uid=null;return 'Could not restore your profile: '+ie.message}p={name:name.trim()}}
    await enter(p.name,false);return ''};
  window.sbResume=async()=>{
    const {data,error}=await CL.auth.getSession();if(error||!data||!data.session)return false;
    uid=data.session.user.id;let {data:p,error:pe}=await CL.from('profiles').select('name').eq('id',uid).maybeSingle();
    if(pe){uid=null;return false}
    if(!p){const fallback=(data.session.user.email||'player@crimsonvault.game').split('@')[0].replace(/_/g,' ');
      const {error:ie}=await CL.from('profiles').insert({id:uid,name:fallback});
      if(ie){uid=null;return false}p={name:fallback}}
    await enter(p.name,false);return true};
  addEventListener('visibilitychange',()=>{if(document.hidden)flush()});addEventListener('pagehide',()=>{flush()});
  async function audit(action,target=null,details={}){const {error}=await CL.rpc('admin_log_action',{p_action:action,p_target:target,p_details:details});if(error)throw error;}
  /* ---- API object handed to the app as SB ---- */
  const API={
    async logAdminAction(action,target=null,details={}){await audit(action,target,details);},
    async ownerListAdmins(){const {data,error}=await CL.rpc('owner_list_admins');if(error)throw error;return data||[];},
    async ownerSearchPlayers(query){const {data,error}=await CL.rpc('owner_search_players',{p_query:query||''});if(error)throw error;return data||[];},
    async ownerManageAdmin(target,enabled){const {data,error}=await CL.rpc('owner_manage_admin',{p_target:target,p_enabled:!!enabled});if(error)throw error;return data;},
    async adminSearchPlayers(query){const {data,error}=await CL.rpc('admin_search_players',{p_query:query||''});if(error)throw error;return data||[];},
    async recordModeration(target,kind,reason){const {data,error}=await CL.rpc('admin_record_moderation',{p_target:target,p_kind:kind,p_reason:reason});if(error)throw error;return data;},
    async listModeration(target=null,limit=100){const {data,error}=await CL.rpc('admin_list_moderation',{p_target:target,p_limit:limit});if(error)throw error;return data||[];},
    async deleteCommunityContent(kind,id){const {data,error}=await CL.rpc('admin_delete_community_content',{p_kind:kind,p_id:id});if(error)throw error;return data;},
    async pushConfig(key,value){const {error}=await CL.from('config').upsert({key,value,updated_at:new Date().toISOString()});if(error)throw error;await audit('Updated global configuration',key,{config:key});return true},
    async bumpDrop(k){const {error}=await CL.rpc('bump_drop',{k});if(error)throw error;await audit('Sent global reward drop',k,{reward:k});return true},
    async listAudit(limit=150){if(!IS_ADMIN)throw new Error('Admin access required.');const {data,error}=await CL.rpc('admin_list_audit',{p_limit:limit});if(error)throw error;return data||[]},
    async listProfiles(col){const {data,error}=await CL.from('profiles').select('id,name,val,uniq,opened,best,bid').order(col,{ascending:false}).limit(100);if(error)throw error;return data||[]},
    async adminOverview(){
      if(!IS_ADMIN)throw new Error('Admin access required.');
      const [countRes,topRes,recentRes,bansRes]=await Promise.all([
        CL.from('profiles').select('id',{count:'exact',head:true}),
        CL.from('profiles').select('id,name,val,uniq,opened,updated_at').order('val',{ascending:false}).limit(8),
        CL.from('profiles').select('id,name,val,uniq,opened,updated_at').order('updated_at',{ascending:false}).limit(8),
        CL.from('player_bans').select('user_id,kind,expires_at')
      ]);
      for(const r of [countRes,topRes,recentRes,bansRes])if(r.error)throw r.error;
      const now=Date.now(),bans=(bansRes.data||[]).filter(x=>!x.expires_at||new Date(x.expires_at).getTime()>now);
      return {players:countRes.count||0,activeBans:bans.length,top:topRes.data||[],recent:recentRes.data||[]};
    },
    async listBans(){const {data,error}=await CL.from('player_bans').select('user_id,kind,message,expires_at,created_at').order('created_at',{ascending:false});if(error)throw error;return data||[]},
    async setBan(userId,kind,duration,message){
      if(userId===uid)return 'You cannot ban your own admin account.';
      const {data:admin,error:ae}=await CL.from('admins').select('id').eq('id',userId).maybeSingle();
      if(ae)return ae.message;if(admin)return 'Admin accounts cannot be banned.';
      const expires_at=kind==='permanent'?null:new Date(Date.now()+duration*(kind==='timeout'?60000:3600000)).toISOString();
      const {error}=await CL.from('player_bans').upsert({user_id:userId,kind,message:message||'Your account is currently restricted from Crimson Vault.',expires_at,created_by:uid,created_at:new Date().toISOString()});
      if(error)return error.message;await audit(kind==='permanent'?'Permanently banned player':kind==='timeout'?'Timed out player':'Temporarily banned player',userId,{kind,duration,message:message||''});return '';
    },
    async removeBan(userId){const {error}=await CL.from('player_bans').delete().eq('user_id',userId);if(error)return error.message;await audit('Unbanned player',userId,{});return ''},
    async sendInbox(userId,msg){const {error}=await CL.rpc('admin_send_inbox',{target_user_id:userId,message:msg});if(error)return error.message;await audit('Changed player account',userId,{message:msg});return ''},
    async adminInventory(action,target,itemType=null,itemId=null,amount=1,unitPrice=0){
      const {data,error}=await CL.rpc('admin_inventory_manage',{p_action:action,p_target:target,p_item_type:itemType,p_item_id:itemId==null?null:String(itemId),p_amount:amount,p_unit_price:unitPrice});
      if(error)throw error;await audit('Inventory action: '+action,target,{item_type:itemType,item_id:itemId,amount,unit_price:unitPrice});return data||{};
    },
    async listMarketplace(){
      const {data,error}=await CL.rpc('market_rpc',{p_action:'list'});
      if(error)throw error;return data||{};
    },
    async marketAction(action,args={}){
      const {data,error}=await CL.rpc('market_rpc',{
        p_action:action,p_id:args.id??null,p_card:args.card??null,p_amount:args.amount??null,
        p_hours:args.hours??null,p_other:args.other??null,p_want:args.want??null,p_accept:args.accept??null
      });
      if(error)throw error;return data||{};
    },
    async listCommunity(){
      const {data:posts,error}=await CL.from('community_posts').select('id,user_id,card_id,caption,created_at').order('created_at',{ascending:false}).limit(40);
      if(error)throw error;
      const ids=(posts||[]).map(p=>p.id),users=[...new Set((posts||[]).map(p=>p.user_id))];
      if(!ids.length)return [];
      const [pr,lr,cr]=await Promise.all([
        CL.from('profiles').select('id,name').in('id',users),
        CL.from('community_likes').select('post_id,user_id').in('post_id',ids),
        CL.from('community_comments').select('id,post_id,user_id,body,created_at').in('post_id',ids).order('created_at',{ascending:true})
      ]);
      if(pr.error)throw pr.error;if(lr.error)throw lr.error;if(cr.error)throw cr.error;
      const names=Object.fromEntries((pr.data||[]).map(x=>[x.id,x.name]));
      const cUsers=[...new Set((cr.data||[]).map(x=>x.user_id))].filter(x=>!names[x]);
      if(cUsers.length){const more=await CL.from('profiles').select('id,name').in('id',cUsers);if(more.error)throw more.error;(more.data||[]).forEach(x=>names[x.id]=x.name)}
      return (posts||[]).map(p=>({ ...p, author:names[p.user_id]||'Player',
        likes:(lr.data||[]).filter(x=>x.post_id===p.id).length,
        liked:(lr.data||[]).some(x=>x.post_id===p.id&&x.user_id===uid),
        comments:(cr.data||[]).filter(x=>x.post_id===p.id).map(x=>({...x,author:names[x.user_id]||'Player',mine:x.user_id===uid}))}));
    },
    async createCommunityPost(cardId,caption){
      const {data,error}=await CL.from('community_posts').insert({user_id:uid,card_id:cardId,caption}).select('id').single();
      if(error)throw error;return data;
    },
    async toggleCommunityLike(postId,liked){
      const q=liked?CL.from('community_likes').delete().eq('post_id',postId).eq('user_id',uid):CL.from('community_likes').insert({post_id:postId,user_id:uid});
      const {error}=await q;if(error)throw error;
    },
    async addCommunityComment(postId,body){
      const {error}=await CL.from('community_comments').insert({post_id:postId,user_id:uid,body});
      if(error)throw error;
    },
    async deleteCommunityPost(postId){
      const {error}=await CL.from('community_posts').delete().eq('id',postId);if(error)throw error;
    },
    async deleteCommunityComment(commentId){
      const {error}=await CL.from('community_comments').delete().eq('id',commentId).eq('user_id',uid);if(error)throw error;
    }
  };
  loadLib().then(()=>{CL=window.supabase.createClient(CFG.url,CFG.anonKey,{auth:{persistSession:true,autoRefreshToken:true,storage:window.localStorage}});window.__sbResolve(API)},e=>{window.__sbResolve(null)});
})();
