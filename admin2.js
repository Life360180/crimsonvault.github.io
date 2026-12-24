/* Admin panel: commands, players, settings, custom cards, custom packs. */
const CV_OWNER_ID='80167ad1-0d8e-4cc2-83c5-e77855951e22';
const cvIsOwner=()=>window.CV_IS_OWNER===true||ME?.key===CV_OWNER_ID;
const clean=s=>String(s==null?'':s).replace(/[<>&"'`\\]/g,'').trim();
function iconPicker(id,val){return `<div class="picker" id="${id}" data-v="${IC[val]?val:'star-circle'}">${ICON_PICK.map(n=>`<button type="button" data-n="${n}" class="${n===(IC[val]?val:'star-circle')?'on':''}" title="${n}">${ic(n)}</button>`).join('')}</div>`}
function wirePicker(id){const p=$('#'+id);p.onclick=e=>{const b=e.target.closest('button');if(!b)return;p.dataset.v=b.dataset.n;p.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))}}
let admTab='cmd',cmdQ='',cmdShown=120,editCard=-1;
function vAdmin(){
  if(admTab==='owner'&&!cvIsOwner()){admTab='cmd';}
  if(SB_ON?!IS_ADMIN:sessionStorageGet('cv.admin')!=='1'){sessionStorageSet('cv.admin','0');go('packs');return}
  $('#view').onclick=null;
  const tabs=[['cmd','Commands','console-line'],['ply','Players','account-group'],['inv','Inventory','cards-playing'],['set','Settings','tune-variant'],['cc','Custom cards','cards-playing'],['cp','Custom packs','package-variant'],['ev','Events','lightning-bolt'],['tools','Server tools','shield-star'],['logs','Admin logs','clipboard-text-clock'],['mod','Moderation','gavel'],...(cvIsOwner()?[['owner','Owner tools','crown']]:[])];
  $('#view').innerHTML=`${sec('Admin panel','Applies to your account')}<button class="btn ghost sm" id="lock" type="button" style="margin-bottom:14px">${ic('lock')}Lock panel</button>
  <div class="tabs2 wide" id="at">${tabs.map(t=>`<button data-t="${t[0]}" type="button" class="${admTab===t[0]?'on':''}">${ic(t[2])}${t[1]}</button>`).join('')}</div><div id="ab" style="margin-top:18px"></div>`;
  $('#at').onclick=e=>{const b=e.target.closest('button');if(b){if(SB_ON&&IS_ADMIN)SB.logAdminAction('Opened admin section',b.dataset.t,{}).catch(()=>{});admTab=b.dataset.t;vAdmin()}};
  $('#lock').onclick=()=>{if(SB_ON&&IS_ADMIN)SB.logAdminAction('Locked admin panel').catch(()=>{});sessionStorageSet('cv.admin','0');go('packs')};
  ({cmd:aCmd,ply:aPly,inv:aAdminInventory,set:aSet,cc:aCards,cp:aPacks,ev:aEvents,tools:aServerTools,logs:aAuditLogs,mod:aModeration,owner:aOwnerTools})[admTab]($('#ab'))}
/* ---- commands ---- */
function aCmd(el){
  el.innerHTML=`<p class="muted">${fmt(CMDS.length)} commands. They apply to your own account.</p>
  <form id="cf" class="bar"><input id="cin" style="flex:1;min-width:220px" placeholder='Type a command, e.g. "coins 5000", "pack mythic 2", "card 777"' aria-label="Command"><button class="btn" type="submit">Run</button></form>
  <div class="log" id="log">Ready.</div>
  <div class="bar" style="margin-top:18px"><input id="cs" placeholder="Search ${fmt(CMDS.length)} commands" value="${cmdQ}" aria-label="Search commands"><span class="muted" id="cc"></span></div><div class="cmds" id="cl"></div>`;
  const log=t=>{$('#log').textContent=t;coinBar()};
  const list=()=>{const q=cmdQ.trim().toLowerCase(),f=q?CMDS.filter(c=>(c.name+' '+c.desc).toLowerCase().includes(q)):CMDS;
    $('#cc').textContent=fmt(f.length)+' shown';
    $('#cl').innerHTML=f.slice(0,cmdShown).map(c=>`<div class="cmd"><div style="min-width:0"><code>${c.name}</code><div class="muted tiny">${c.desc}</div></div><button class="btn" data-n="${c.name}" type="button">Run</button></div>`).join('')+(f.length>cmdShown?'<button class="btn ghost" id="cm" type="button">Show more</button>':'');
    const cm=$('#cm');if(cm)cm.onclick=()=>{cmdShown+=240;list()}};
  list();
  $('#cs').oninput=e=>{cmdQ=e.target.value;cmdShown=120;list()};
  $('#cl').onclick=e=>{const b=e.target.closest('button[data-n]');if(b){const cmd=b.dataset.n;log(runCommand(cmd));if(SB_ON&&IS_ADMIN)SB.logAdminAction('Ran admin command',cmd,{}).catch(()=>{})}};
  $('#cf').onsubmit=e=>{e.preventDefault();const cmd=$('#cin').value;log(runCommand(cmd));if(SB_ON&&IS_ADMIN)SB.logAdminAction('Ran admin command',cmd,{}).catch(()=>{});$('#cin').value=''}}
/* ---- players ---- */
function aPly(el){
  if(SB_ON){if(typeof aPlyOnline==='function')return aPlyOnline(el);el.innerHTML='<p class="err">Ban tools failed to load. Refresh the page.</p>';return;}
  const us=users(),keys=Object.keys(us);
  const packOpts=PK.map(p=>`<option>${p}</option>`).join('');
  el.innerHTML=`<div class="tbw"><table class="pl"><thead><tr><th>Player</th><th>Coins</th><th>Cards</th><th>Unique</th><th>Packs opened</th></tr></thead><tbody>${keys.map(k=>{const d=us[k].data;return `<tr><td>${us[k].name}${k===ME.key?' (you)':''}</td><td>${fmt(d.coins)}</td><td>${fmt(totalCards(d.inv))}</td><td>${fmt(Object.keys(d.inv).length)}</td><td>${fmt(d.opened)}</td></tr>`}).join('')}</tbody></table></div>
  <div class="form"><div><label for="pp">Player</label><select id="pp">${keys.map(k=>`<option value="${k}" ${k===ME.key?'selected':''}>${us[k].name}</option>`).join('')}</select></div>
  <div><label for="pn">Amount</label><input id="pn" type="number" min="1" value="1000"></div>
  <div><label for="pk">Pack</label><select id="pk">${packOpts}</select></div>
  <div><label for="pc">Card number</label><input id="pc" type="number" min="1" max="${TOTALC()}" value="1"></div></div>
  <div class="acts" style="flex-wrap:wrap"><button class="btn" data-a="coins" type="button">Give coins</button><button class="btn" data-a="take" type="button">Take coins</button><button class="btn" data-a="pack" type="button">Give packs</button><button class="btn" data-a="card" type="button">Give card copies</button><button class="btn ghost" data-a="reset" type="button">Reset account</button><button class="btn ghost" data-a="del" type="button">Delete account</button></div>
  <div class="log" id="log">Choose a player and an action.</div>`;
  el.querySelector('.acts').onclick=e=>{const b=e.target.closest('button');if(!b)return;
    const k=$('#pp').value,u=us[k],n=Math.max(1,parseInt($('#pn').value)||1),a=b.dataset.a,L=t=>{$('#log').textContent=t};
    if(!u)return;
    const add=(m,id,q)=>{m[id]=(m[id]||0)+q};
    if(a==='coins'){u.data.coins+=n;L('Gave '+fmt(n)+' coins to '+u.name)}
    else if(a==='take'){u.data.coins=Math.max(0,u.data.coins-n);L('Took '+fmt(n)+' coins from '+u.name)}
    else if(a==='pack'){const p=$('#pk').value;add(u.data.packs,p,n);L('Gave '+n+' '+p+' pack(s) to '+u.name)}
    else if(a==='card'){const id=(parseInt($('#pc').value)||1)-1;if(id<0||id>=TOTALC())return L('Card numbers run 1 to '+TOTALC());add(u.data.inv,id,n);L('Gave '+n+' x '+cardName(id)+' to '+u.name)}
    else if(a==='reset'){u.data=newData();L('Reset '+u.name)}
    else if(a==='del'){if(k===ME.key)return L('You cannot delete the account you are signed in to.');delete us[k];L('Deleted '+u.name)}
    lsSet(DB_KEY,us);coinBar();if(a==='del')aPly(el)}}
/* ---- settings ---- */
function aSet(el){
  const s=CUS.set;
  el.innerHTML=`<p class="muted">These settings apply to every account in this browser.</p><form id="sf" class="form">
  <div><label for="sl">Luck boost (0 to 0.5)</label><input id="sl" type="number" step="0.05" min="0" max="0.5" value="${s.luck}"></div>
  <div><label for="ss">Sell price multiplier</label><input id="ss" type="number" step="0.1" min="0" max="100" value="${s.sellMult}"></div>
  <div><label for="sp">Pack price multiplier</label><input id="sp" type="number" step="0.1" min="0" max="100" value="${s.priceMult}"></div>
  <div><label for="sd">Daily reward multiplier</label><input id="sd" type="number" step="0.1" min="0" max="100" value="${s.dailyMult}"></div>
  <div class="full acts"><button class="btn" type="submit" style="max-width:200px">Save settings</button><button class="btn ghost" id="sr" type="button" style="max-width:200px">Reset to defaults</button></div></form>`;
  const num=(id,d,lo,hi)=>{const v=parseFloat($(id).value);return isNaN(v)?d:Math.min(hi,Math.max(lo,v))};
  $('#sf').onsubmit=e=>{e.preventDefault();CUS.set={luck:num('#sl',0,0,.5),sellMult:num('#ss',1,0,100),priceMult:num('#sp',1,0,100),dailyMult:num('#sd',1,0,100)};saveCustom();if(SB_ON&&IS_ADMIN)SB.logAdminAction('Changed local admin settings',null,CUS.set).catch(()=>{});toast('Settings saved')};
  $('#sr').onclick=()=>{CUS.set={luck:0,sellMult:1,priceMult:1,dailyMult:1};saveCustom();if(SB_ON&&IS_ADMIN)SB.logAdminAction('Reset local admin settings').catch(()=>{});aSet(el);toast('Defaults restored')}}
/* ---- custom cards ---- */
function aCards(el){
  const c=editCard>=0?CUS.cards[editCard]:null,live=CUS.cards.map((x,i)=>[x,i]).filter(p=>p[0]&&!p[0].del);
  el.innerHTML=`<h3>${c?'Edit custom card':'New custom card'}</h3><form id="cf2" class="form">
  <div><label for="cn">Name</label><input id="cn" maxlength="24" required value="${c?c.n:''}"></div>
  <div class="full"><label>Icon</label>${iconPicker('ci',c?c.i:'star-circle')}</div>
  <div><label for="cr">Rarity</label><select id="cr">${RARS.map((r,i)=>`<option value="${i}" ${c&&c.r===i?'selected':''}>${r.k}</option>`).join('')}</select></div>
  <div><label for="cs">Sell price (blank = rarity default)</label><input id="cs" type="number" min="0" value="${c&&c.s!==null&&c.s!==undefined&&c.s!==''?c.s:''}"></div>
  <div><label for="cd">Where it drops</label><select id="cd"><option value="0">Only in packs that list it</option><option value="1" ${c&&c.inPool?'selected':''}>In every pack (joins the pool)</option></select></div>
  <div style="align-self:end"><button class="btn" type="submit" style="width:100%">${c?'Save card':'Create card'}</button></div></form>
  <h3 style="margin-bottom:12px">Custom cards (${live.length})</h3>`+
  (live.length?`<div class="cards">${live.map(([x,i])=>`<div class="crow">${cardHTML(N_CARDS+i)}<div class="acts"><button class="btn ghost" data-g="${i}" type="button">Give</button><button class="btn ghost" data-e="${i}" type="button">Edit</button><button class="btn ghost" data-d="${i}" type="button">Delete</button></div></div>`).join('')}</div>`:'<p class="muted">No custom cards yet.</p>');
  wirePicker('ci');
  $('#cf2').onsubmit=e=>{e.preventDefault();
    const s=$('#cs').value,o={n:clean($('#cn').value).slice(0,24)||'Custom Card',i:$('#ci').dataset.v,r:+$('#cr').value,s:s===''?null:Math.max(0,parseInt(s)||0),inPool:$('#cd').value==='1'};
    if(editCard>=0)CUS.cards[editCard]=o;else CUS.cards.push(o);
    editCard=-1;saveCustom();toast('Card saved');aCards(el)};
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.g!==undefined){addCard(N_CARDS+ +b.dataset.g);save();toast('Added to your inventory')}
    if(b.dataset.e!==undefined){editCard=+b.dataset.e;aCards(el);window.scrollTo(0,0)}
    if(b.dataset.d!==undefined){const i=+b.dataset.d;CUS.cards[i]={n:'Removed Card',i:'close',r:0,s:0,del:true,inPool:false};
      for(const p of Object.values(CUS.packs))p.cards=(p.cards||[]).filter(id=>id!==N_CARDS+i);
      saveCustom();toast('Card deleted');aCards(el)}}}
/* ---- custom packs ---- */
function aPacks(el){
  const live=CUS.cards.map((x,i)=>[x,i]).filter(p=>p[0]&&!p[0].del),base=PACKS.Crimson.w.concat([0]);
  el.innerHTML=`<h3>New custom pack</h3><p class="muted tiny">Saving a name that already exists replaces that custom pack. Pick featured cards to make the pack draw only from them, or leave the list empty to use the rarity chances.</p>
  <form id="pf" class="form">
  <div><label for="pn1">Pack name</label><input id="pn1" maxlength="14" required placeholder="e.g. Haunted"></div>
  <div><label for="pr">Price (coins)</label><input id="pr" type="number" min="0" value="500"></div>
  <div class="full"><label>Pack icon</label>${iconPicker('pi','package-variant')}</div>
  <div><label for="pc1">Color 1</label><input id="pc1" type="color" value="#c4162c"></div>
  <div><label for="pc2">Color 2</label><input id="pc2" type="color" value="#2a0b10"></div>
  <div class="full muted tiny" style="margin-top:6px">Rarity chances (relative weights)</div>
  ${RARS.map((r,i)=>`<div><label for="w${i}">${r.k}</label><input id="w${i}" type="number" min="0" max="1000" value="${base[i]}"></div>`).join('')}
  <div class="full"><label for="pf2">Featured cards (hold Ctrl or Cmd to pick several)</label><select id="pf2" multiple>${live.map(([x,i])=>`<option value="${N_CARDS+i}">${x.n} (${RARS[x.r].k})</option>`).join('')}</select></div>
  <div class="full"><button class="btn" type="submit" style="max-width:220px">Create pack</button></div></form>
  <h3 style="margin-bottom:12px">Custom packs (${Object.keys(CUS.packs).length})</h3><div class="grid" id="pl2"></div>`;
  $('#pl2').innerHTML=Object.entries(CUS.packs).map(([k,p])=>`<div class="pk" style="--c1:${p.c[0]}">${foilHTML(k,'sm')}<div class="muted tiny">${fmt(p.price)} coins${p.cards&&p.cards.length?' · '+p.cards.length+' featured cards':''}</div><div class="acts"><button class="btn ghost" data-g="${k}" type="button">Give me 1</button><button class="btn ghost" data-d="${k}" type="button">Delete</button></div></div>`).join('')||'<p class="muted">No custom packs yet.</p>';
  wirePicker('pi');
  $('#pf').onsubmit=e=>{e.preventDefault();
    const name=clean($('#pn1').value).replace(/[^A-Za-z0-9 ]/g,'').slice(0,14).trim();
    if(name.length<2)return toast('Use 2 to 14 letters or numbers for the name.');
    if(CORE_PACKS.some(p=>p.toLowerCase()===name.toLowerCase()))return toast('That name belongs to a built-in pack.');
    const w=RARS.map((r,i)=>Math.max(0,parseInt($('#w'+i).value)||0)),cards=[...$('#pf2').selectedOptions].map(o=>+o.value);
    if(!cards.length&&!w.some(x=>x>0))return toast('Give at least one rarity a chance above 0, or pick featured cards.');
    const old=Object.keys(CUS.packs).find(k=>k.toLowerCase()===name.toLowerCase());if(old)delete CUS.packs[old];
    CUS.packs[name]={price:Math.max(0,parseInt($('#pr').value)||0),icon:$('#pi').dataset.v,c:[$('#pc1').value,$('#pc2').value],w,cards};
    saveCustom();toast('Pack created');aPacks(el)};
  $('#pl2').onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.g){addPack(b.dataset.g,1);save();toast('Added a '+b.dataset.g+' pack')}
    if(b.dataset.d){delete CUS.packs[b.dataset.d];saveCustom();toast('Pack deleted');aPacks(el)}}}
boot();

/* ---- global server tools ---- */
function aServerTools(el){
  el.innerHTML=`
    <div class="bar" style="justify-content:space-between;align-items:center;margin-bottom:14px">
      <div><h3 style="margin:0">Crimson Vault command center</h3><p class="muted tiny" style="margin:4px 0 0">Global controls, live stats and admin utilities.</p></div>
      <button class="btn ghost sm" id="cvRefresh" type="button">${ic('refresh')}Refresh</button>
    </div>
    <div class="stats">
      <div class="stat"><div><b id="cvPlayers">—</b><span>Registered players</span></div></div>
      <div class="stat"><div><b id="cvBans">—</b><span>Active bans</span></div></div>
      <div class="stat"><div><b id="cvTop">—</b><span>Top collection value</span></div></div>
    </div>
    <h3 style="margin:22px 0 10px">Admin quick launch</h3>
    <div class="grid" style="margin:12px 0">
      <button class="btn ghost" id="cvPlayersBtn" type="button">${ic('account-group')}Player manager</button>
      <button class="btn ghost" id="cvInventoryBtn" type="button">${ic('cards-playing')}Inventory browser</button>
      <button class="btn ghost" id="cvEventsBtn" type="button">${ic('lightning-bolt')}Event manager</button>
      <button class="btn ghost" id="cvSettingsBtn" type="button">${ic('tune-variant')}Settings</button>
      <button class="btn ghost" id="cvCommandsBtn" type="button">${ic('console')}Command console</button>
      <button class="btn ghost" id="cvCardsBtn" type="button">${ic('cards')}Custom cards</button>
    </div>
    <div class="form">
      <div><h3 style="margin:0 0 10px">Top collectors</h3><div id="cvTopList" class="log">Loading...</div></div>
      <div><h3 style="margin:0 0 10px">Recently updated players</h3><div id="cvRecentList" class="log">Loading...</div></div>
    </div>
    <h3 style="margin:24px 0 10px">Global economy controls</h3>
    <p class="muted tiny">These multipliers apply to every player after the new settings sync.</p>
    <div class="form">
      <div><label for="cvLuck">Pack luck boost (0–0.5)</label><input id="cvLuck" type="number" min="0" max="0.5" step="0.05"></div>
      <div><label for="cvSell">Card sell multiplier (0–100)</label><input id="cvSell" type="number" min="0" max="100" step="0.1"></div>
      <div><label for="cvPrice">Pack price multiplier (0–100)</label><input id="cvPrice" type="number" min="0" max="100" step="0.1"></div>
      <div><label for="cvDaily">Daily reward multiplier (0–100)</label><input id="cvDaily" type="number" min="0" max="100" step="0.1"></div>
      <div class="full acts"><button class="btn" id="cvSaveEconomy" type="button">Publish global economy settings</button><button class="btn ghost" id="cvResetEconomy" type="button">Reset multipliers</button></div>
    </div>
    <h3 style="margin:24px 0 10px">Global player gift drop</h3>
    <p class="muted tiny">Send the selected reward to every account through the existing global gift system. Players receive it when their account syncs.</p>
    <div class="form">
      <div><label for="cvGift">Gift type</label><select id="cvGift"><option value="gift">Obsidian pack</option><option value="shower">1,000 coins</option><option value="hacker">Hacker pack</option><option value="admincard">Admin card</option></select></div>
      <div class="full"><button class="btn" id="cvSendGift" type="button">Send global gift</button></div>
    </div>
    <h3 style="margin:24px 0 10px">Global announcement</h3>
    <div class="form">
      <div class="full"><label for="cvNotice">Message for every player</label><textarea id="cvNotice" rows="3" maxlength="240" placeholder="Write a server announcement..."></textarea></div>
      <div><label for="cvNoticeType">Announcement style</label><select id="cvNoticeType"><option value="info">Info</option><option value="event">Event</option><option value="warning">Important</option></select></div>
      <div class="full acts"><button class="btn" id="cvPublish" type="button">Publish to everyone</button><button class="btn ghost" id="cvClear" type="button">Clear announcement</button></div>
    </div>
    <h3 style="margin:24px 0 10px">Server activity snapshot</h3>
    <div class="acts" style="flex-wrap:wrap"><button class="btn ghost" id="cvExport" type="button">Export leaderboard CSV</button><button class="btn ghost" id="cvCopy" type="button">Copy server summary</button></div>
    <div class="log" id="cvToolLog" style="margin-top:12px">Checking server...</div>`;
  const $in=s=>el.querySelector(s),log=$in('#cvToolLog');
  const goTab=t=>{admTab=t;vAdmin()};
  for(const [id,t] of [['cvPlayersBtn','ply'],['cvInventoryBtn','inv'],['cvEventsBtn','ev'],['cvSettingsBtn','set'],['cvCommandsBtn','cmd'],['cvCardsBtn','cc']])$in('#'+id).onclick=()=>goTab(t);
  const safe=s=>clean(s||'Player').slice(0,32);
  const date=s=>s?new Date(s).toLocaleString():'—';
  const drawRows=(items,mode)=>items.length?items.map((p,i)=>mode==='top'?(i+1)+'. '+safe(p.name)+' — '+fmt(p.val||0)+' value · '+fmt(p.uniq||0)+' unique':safe(p.name)+' — updated '+date(p.updated_at)).join('\\n'):'No data yet.';
  let snapshot=null;
  async function refresh(){
    const b=$in('#cvRefresh');b.disabled=true;log.textContent='Loading live server data...';
    try{
      snapshot=await SB.adminOverview();
      $in('#cvPlayers').textContent=fmt(snapshot.players);$in('#cvBans').textContent=fmt(snapshot.activeBans);
      $in('#cvTop').textContent=snapshot.top.length?fmt(snapshot.top[0].val||0):'0';
      $in('#cvTopList').textContent=drawRows(snapshot.top,'top');$in('#cvRecentList').textContent=drawRows(snapshot.recent,'recent');
      log.textContent='Server connected · refreshed '+new Date().toLocaleTimeString();
    }catch(e){log.textContent='Could not load server overview: '+(e.message||e)}
    finally{b.disabled=false}
  }
  $in('#cvRefresh').onclick=refresh;
  const settings=Object.assign({luck:0,sellMult:1,priceMult:1,dailyMult:1},CUS.set||{});
  $in('#cvLuck').value=settings.luck;$in('#cvSell').value=settings.sellMult;$in('#cvPrice').value=settings.priceMult;$in('#cvDaily').value=settings.dailyMult;
  const number=(id,fallback,min,max)=>{const n=Number($in(id).value);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback};
  $in('#cvSaveEconomy').onclick=async()=>{
    const b=$in('#cvSaveEconomy');b.disabled=true;
    const next={luck:number('#cvLuck',0,0,.5),sellMult:number('#cvSell',1,0,100),priceMult:number('#cvPrice',1,0,100),dailyMult:number('#cvDaily',1,0,100)};
    try{await SB.pushConfig('custom',{cards:CUS.cards,packs:CUS.packs,set:next});CUS.set=next;log.textContent='Global economy settings published.'}
    catch(e){log.textContent='Economy update failed: '+(e.message||e)}
    finally{b.disabled=false}
  };
  $in('#cvResetEconomy').onclick=()=>{$in('#cvLuck').value=0;$in('#cvSell').value=1;$in('#cvPrice').value=1;$in('#cvDaily').value=1};
  $in('#cvSendGift').onclick=async()=>{
    const b=$in('#cvSendGift');if(!confirm('Send this reward to every player?'))return;b.disabled=true;
    try{await SB.bumpDrop($in('#cvGift').value);log.textContent='Global gift queued. Players receive it when their account syncs.'}
    catch(e){log.textContent='Gift failed: '+(e.message||e)}
    finally{b.disabled=false}
  };
  const current=window.CV_ANNOUNCEMENT||null;$in('#cvNotice').value=current&&current.message||'';$in('#cvNoticeType').value=current&&current.type||'info';
  $in('#cvPublish').onclick=async()=>{
    const message=$in('#cvNotice').value.trim();if(!message){log.textContent='Enter an announcement first.';return}
    const b=$in('#cvPublish');b.disabled=true;
    try{await SB.pushConfig('announcement',{active:true,message:message.slice(0,240),type:$in('#cvNoticeType').value,updated_at:new Date().toISOString()});log.textContent='Announcement published to every player.'}
    catch(e){log.textContent='Publish failed: '+(e.message||e)}
    finally{b.disabled=false}
  };
  $in('#cvClear').onclick=async()=>{
    const b=$in('#cvClear');b.disabled=true;
    try{await SB.pushConfig('announcement',{active:false,message:'',type:'info',updated_at:new Date().toISOString()});$in('#cvNotice').value='';log.textContent='Announcement cleared for everyone.'}
    catch(e){log.textContent='Clear failed: '+(e.message||e)}
    finally{b.disabled=false}
  };
  $in('#cvExport').onclick=()=>{
    if(!snapshot)return log.textContent='Refresh server data first.';
    const rows=[['Rank','Username','Collection value','Unique cards','Packs opened'],...snapshot.top.map((p,i)=>[i+1,p.name,p.val||0,p.uniq||0,p.opened||0])];
    const csv=rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='crimson-vault-leaderboard.csv';a.click();URL.revokeObjectURL(url);log.textContent='Leaderboard CSV exported.';
  };
  $in('#cvCopy').onclick=()=>{
    if(!snapshot)return log.textContent='Refresh server data first.';
    const summary='Crimson Vault server summary\\nRegistered players: '+snapshot.players+'\\nActive bans: '+snapshot.activeBans+'\\nTop collector: '+(snapshot.top[0]?snapshot.top[0].name+' ('+snapshot.top[0].val+')':'None');
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(summary).then(()=>log.textContent='Server summary copied.').catch(()=>log.textContent=summary);else log.textContent=summary;
  };
  refresh();
}


/* ---- permanent admin audit trail ---- */
function aAuditLogs(el){
  el.innerHTML='<div class="bar" style="justify-content:space-between;align-items:center"><div><h3 style="margin:0">Admin activity log</h3><p class="muted tiny" style="margin:4px 0 0">Server-recorded actions from every admin account.</p></div><button class="btn ghost sm" id="auditRefresh" type="button">Refresh</button></div><input id="auditSearch" style="width:100%;margin:12px 0" placeholder="Search admin, action, player or details"><div id="auditRows" class="log">Loading audit history...</div><p class="muted tiny">Newest actions appear first. Logs are stored in Supabase and are only readable by admins.</p>';
  const rows=el.querySelector('#auditRows'),search=el.querySelector('#auditSearch'),refresh=el.querySelector('#auditRefresh');
  let entries=[];
  const render=()=>{
    const q=search.value.trim().toLowerCase();
    const shown=entries.filter(x=>[x.actor_name,x.action,x.target,JSON.stringify(x.details||{})].join(' ').toLowerCase().includes(q));
    rows.replaceChildren();
    if(!shown.length){rows.textContent=entries.length?'No matching activity.':'No admin activity recorded yet.';return}
    shown.forEach(x=>{
      const item=document.createElement('div');item.className='cmd';item.style.cssText='display:block;margin:0 0 10px;padding:12px;border-bottom:1px solid #ffffff18';
      const top=document.createElement('div');top.style.cssText='display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap';
      const who=document.createElement('b');who.textContent=x.actor_name||'Admin';
      const when=document.createElement('span');when.className='muted tiny';when.textContent=x.created_at?new Date(x.created_at).toLocaleString():'Unknown time';
      top.append(who,when);
      const action=document.createElement('div');action.style.cssText='margin-top:6px;font-weight:700';action.textContent=x.action||'Admin action';
      const target=document.createElement('div');target.className='muted tiny';target.textContent=x.target?'Target: '+x.target:'Global action';
      const details=document.createElement('div');details.className='muted tiny';details.style.cssText='margin-top:5px;overflow-wrap:anywhere';details.textContent=Object.keys(x.details||{}).length?JSON.stringify(x.details):'';
      item.append(top,action,target,details);rows.append(item);
    });
  };
  const load=async()=>{
    refresh.disabled=true;rows.textContent='Loading audit history...';
    try{entries=await SB.listAudit(300);render()}
    catch(e){rows.textContent='Could not load admin logs: '+(e.message||e)}
    finally{refresh.disabled=false}
  };
  refresh.onclick=load;search.oninput=render;load();
}

/* ---- owner-only tools ---- */
function aOwnerTools(el){
  if(!cvIsOwner()){admTab='cmd';return vAdmin()}
  el.innerHTML='<div class="bar" style="justify-content:space-between;align-items:center"><div><h3 style="margin:0">Owner control center</h3><p class="muted tiny" style="margin:4px 0 0">Private overview for the Life360 owner account.</p></div><button class="btn ghost sm" id="ownerRefresh" type="button">Refresh</button></div><div class="stats" style="margin:14px 0"><div class="stat"><div><b id="ownerAdminCount">—</b><span>Administrators</span></div></div><div class="stat"><div><b id="ownerPlayerCount">—</b><span>Matching players</span></div></div></div><h3 style="margin:22px 0 10px">Administrator roster</h3><div id="ownerAdmins" class="log">Loading administrators…</div><h3 style="margin:22px 0 10px">Player lookup</h3><div class="bar"><input id="ownerSearch" style="flex:1;min-width:180px" maxlength="40" placeholder="Search username"><button class="btn" id="ownerFind" type="button">Search</button></div><div id="ownerResults" class="log" style="margin-top:10px">Search for a player.</div><div class="log" id="ownerLog" style="margin-top:12px">Owner tools ready.</div>';
  const q=s=>el.querySelector(s),admins=q('#ownerAdmins'),results=q('#ownerResults');
  async function loadAdmins(){
    try{const list=await SB.ownerListAdmins();q('#ownerAdminCount').textContent=fmt(list.length);admins.replaceChildren();list.forEach(p=>{const row=document.createElement('div');row.className='cmd';const name=document.createElement('b');name.textContent=p.name+(p.id==='80167ad1-0d8e-4cc2-83c5-e77855951e22'?' · OWNER':'');row.append(name);if(p.id!=='80167ad1-0d8e-4cc2-83c5-e77855951e22'){const btn=document.createElement('button');btn.type='button';btn.className='btn ghost sm';btn.textContent='Remove admin';btn.style.marginLeft='auto';btn.onclick=async()=>{if(!confirm('Remove administrator access from '+p.name+'?'))return;btn.disabled=true;try{await SB.ownerManageAdmin(p.id,false);q('#ownerLog').textContent=p.name+' is no longer an admin.';await loadAdmins()}catch(e){q('#ownerLog').textContent='Could not remove admin: '+(e.message||e);btn.disabled=false}};row.append(btn)}admins.append(row)});if(!list.length)admins.textContent='No administrators found.'}
    catch(e){admins.textContent='Could not load administrators: '+(e.message||e)}
  }
  async function search(){
    const term=q('#ownerSearch').value.trim();if(!term){results.textContent='Enter a username.';return}
    q('#ownerFind').disabled=true;results.textContent='Searching…';
    try{const list=await SB.ownerSearchPlayers(term);q('#ownerPlayerCount').textContent=fmt(list.length);results.replaceChildren();if(!list.length){results.textContent='No matching players.';return}list.forEach(p=>{const row=document.createElement('div');row.className='cmd';const name=document.createElement('b');name.textContent=p.name;row.append(name);if(p.id!=='80167ad1-0d8e-4cc2-83c5-e77855951e22'){const btn=document.createElement('button');btn.type='button';btn.className='btn sm';btn.textContent='Make admin';btn.style.marginLeft='auto';btn.onclick=async()=>{btn.disabled=true;try{await SB.ownerManageAdmin(p.id,true);q('#ownerLog').textContent=p.name+' is now an admin.';await loadAdmins();await search()}catch(e){q('#ownerLog').textContent='Could not add admin: '+(e.message||e);btn.disabled=false}};row.append(btn)}results.append(row)})}
    catch(e){results.textContent='Search failed: '+(e.message||e)}
    finally{q('#ownerFind').disabled=false}
  }
  q('#ownerFind').onclick=search;q('#ownerSearch').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}};q('#ownerRefresh').onclick=loadAdmins;loadAdmins();
}


/* ---- moderation center ---- */
function aModeration(el){
 el.innerHTML='<div class="sec"><h2>Moderation center</h2><span class="muted">Warnings, staff notes and community cleanup</span></div><div class="bar"><input id="modSearch" style="flex:1;min-width:180px" placeholder="Find player by username"><button class="btn" id="modFind" type="button">Search</button></div><div id="modPlayers" class="log" style="margin-top:10px">Search for a player to review their account.</div><h3 style="margin:20px 0 10px">Recent moderation history</h3><div id="modHistory" class="log">Loading…</div><h3 style="margin:20px 0 10px">Remove community content</h3><div class="bar"><select id="modContentType"><option value="post">Post ID</option><option value="comment">Comment ID</option></select><input id="modContentId" inputmode="numeric" placeholder="Content ID" style="flex:1;min-width:100px"><button class="btn danger" id="modDelete" type="button">Remove</button></div><p class="muted tiny">Removal is permanent. Double-check the content ID before confirming.</p><div class="log" id="modStatus" style="margin-top:10px">Moderation actions are recorded in Admin Logs.</div>';
 const q=s=>el.querySelector(s),players=q('#modPlayers'),history=q('#modHistory');
 async function loadHistory(target=null){history.textContent='Loading…';try{const rows=await SB.listModeration(target,100);history.replaceChildren();if(!rows.length){history.textContent='No moderation records.';return}rows.forEach(x=>{const r=document.createElement('div');r.className='cmd';const b=document.createElement('b');b.textContent=x.kind.toUpperCase()+' · '+x.target_name;r.append(b);const d=document.createElement('div');d.className='muted tiny';d.textContent=x.reason+' — '+x.actor_name+' · '+new Date(x.created_at).toLocaleString();r.append(d);history.append(r)})}catch(e){history.textContent='Could not load history: '+(e.message||e)}}
 async function find(){const term=q('#modSearch').value.trim();if(term.length<2){players.textContent='Enter at least 2 characters.';return}q('#modFind').disabled=true;players.textContent='Searching…';try{const rows=await SB.adminSearchPlayers(term);players.replaceChildren();if(!rows.length){players.textContent='No matching players.';return}rows.forEach(p=>{const card=document.createElement('div');card.className='cmd';const title=document.createElement('b');title.textContent=p.name;card.append(title);for(const kind of ['warning','note']){const btn=document.createElement('button');btn.type='button';btn.className='btn ghost sm';btn.textContent=kind==='warning'?'Issue warning':'Add staff note';btn.style.marginLeft='8px';btn.onclick=async()=>{const reason=prompt(kind==='warning'?'Reason for warning:':'Private staff note:');if(!reason||reason.trim().length<2)return;btn.disabled=true;try{await SB.recordModeration(p.id,kind,reason.trim());q('#modStatus').textContent=(kind==='warning'?'Warning issued to ':'Staff note added for ')+p.name;await loadHistory(p.id)}catch(e){q('#modStatus').textContent='Action failed: '+(e.message||e);btn.disabled=false}};card.append(btn)}const review=document.createElement('button');review.type='button';review.className='btn ghost sm';review.textContent='View history';review.style.marginLeft='8px';review.onclick=()=>loadHistory(p.id);card.append(review);players.append(card)})}catch(e){players.textContent='Search failed: '+(e.message||e)}finally{q('#modFind').disabled=false}}
 q('#modFind').onclick=find;q('#modSearch').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find()}};q('#modDelete').onclick=async()=>{const kind=q('#modContentType').value,id=Number(q('#modContentId').value);if(!Number.isSafeInteger(id)||id<1){q('#modStatus').textContent='Enter a valid content ID.';return}if(!confirm('Permanently remove this '+kind+'?'))return;try{await SB.deleteCommunityContent(kind,id);q('#modStatus').textContent='Community '+kind+' removed.';q('#modContentId').value=''}catch(e){q('#modStatus').textContent='Removal failed: '+(e.message||e)}};loadHistory();
}
