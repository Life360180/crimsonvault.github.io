/* Online mode: Supabase auth, saves, shared events, leaderboard, admin inbox.
   Only active when supabase-config.js defines window.SUPABASE_CONFIG = {url, anonKey}. */
(function(){
  const CFG=window.SUPABASE_CONFIG;
  if(!CFG||!window.__sbResolve)return;
  const CDN='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  let CL=null,uid=null,saveT=null,dirty=false,saving=null,chan=null,poll=null,cfgSeen={};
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
    else if(key==='drops')applyDrops(v,false)}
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
  /* ---- session ---- */
  async function enter(name,isNew){
    const {data:ad}=await CL.from('admins').select('id').eq('id',uid).maybeSingle();IS_ADMIN=!!ad;
    let {data:row}=await CL.from('player_data').select('data').eq('id',uid).maybeSingle();
    const cfg=await loadConfig();
    let data=row&&row.data?row.data:newData();ensure(data);
    ME={key:uid,rec:{name,data}};
    if(!row||isNew){data.drops=Object.assign({},cfg.drops||{}); /* new players do not get old drops */
      await CL.from('player_data').upsert({id:uid,data});await pushScore()}
    applyConfig('events',cfg.events);applyConfig('custom',cfg.custom);
    cfgSeen=cfg;if(row&&!isNew)applyDrops(cfg.drops,false);
    subscribe();await drainInbox().catch(()=>{});
    clearInterval(poll);poll=setInterval(async()=>{try{const c=await loadConfig();for(const k of ['events','custom','drops'])if(JSON.stringify(c[k])!==JSON.stringify(cfgSeen[k]))applyConfig(k,c[k]);cfgSeen=c;await drainInbox()}catch(e){}},20000)}
  function subscribe(){unsub();
    chan=CL.channel('cv-'+uid)
      .on('postgres_changes',{event:'*',schema:'public',table:'config'},p=>{const r=p.new;if(r&&r.key){cfgSeen[r.key]=r.value;applyConfig(r.key,r.value)}})
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'inbox',filter:'user_id=eq.'+uid},()=>drainInbox().catch(()=>{}))
      .subscribe()}
  function unsub(){if(chan){try{CL.removeChannel(chan)}catch(e){}chan=null}}
  async function pushScore(){const s=scoreOf(D());await CL.from('profiles').update({val:s.val,uniq:s.uniq,opened:s.opened,best:s.best,bid:s.bid,updated_at:new Date().toISOString()}).eq('id',uid)}
  async function flush(){clearTimeout(saveT);if(!dirty||!ME||!uid)return;dirty=false;
    try{await CL.from('player_data').upsert({id:uid,data:D(),updated_at:new Date().toISOString()});await pushScore()}catch(e){dirty=true}}
  /* ---- globals used by core.js and ui.js ---- */
  window.sbQueueSave=()=>{dirty=true;clearTimeout(saveT);saveT=setTimeout(flush,1200)};
  window.sbFlush=flush;
  window.sbLeave=()=>{unsub();clearInterval(poll);clearTimeout(saveT);dirty=false;uid=null;CL.auth.signOut().catch(()=>{})};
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
  /* ---- API object handed to the app as SB ---- */
  const API={
    async pushConfig(key,value){const {error}=await CL.from('config').upsert({key,value,updated_at:new Date().toISOString()});if(error)throw error;return true},
    async bumpDrop(k){const {error}=await CL.rpc('bump_drop',{k});if(error)toast('Could not send: '+error.message,'alert-circle-outline')},
    async listProfiles(col){const {data,error}=await CL.from('profiles').select('id,name,val,uniq,opened,best,bid').order(col,{ascending:false}).limit(100);if(error)throw error;return data||[]},
    async sendInbox(userId,msg){const {error}=await CL.rpc('admin_send_inbox',{target_user_id:userId,message:msg});return error?error.message:''},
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
