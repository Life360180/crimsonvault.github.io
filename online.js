/* Online admin tools: player management and account restrictions. */
function aPlyOnline(el){
  el.innerHTML='<p class="muted">Loading players and account restrictions...</p>';
  Promise.all([SB.listProfiles('val'),SB.listBans()]).then(([rows,bans])=>{
    const active=bans.filter(b=>!b.expires_at||new Date(b.expires_at).getTime()>Date.now());
    const banMap=new Map(active.map(b=>[b.user_id,b]));
    const packOpts=PK.map(p=>'<option>'+p+'</option>').join('');
    const playerOpts=rows.map(r=>'<option value="'+r.id+'" '+(r.id===ME.key?'selected':'')+'>'+esc(r.name)+'</option>').join('');
    el.innerHTML=`<p class="muted">Manage player accounts. Bans are checked when a player signs in and while they are online. Admin accounts are protected.</p>
    <div class="tbw"><table class="pl"><thead><tr><th>Player</th><th>Collection value</th><th>Unique</th><th>Packs opened</th><th>Status</th></tr></thead><tbody>${rows.map(r=>{const b=banMap.get(r.id);return `<tr><td>${esc(r.name)}${r.id===ME.key?' (you)':''}</td><td>${fmt(r.val||0)}</td><td>${fmt(r.uniq||0)}</td><td>${fmt(r.opened||0)}</td><td>${b?'<b style="color:#ff687b">'+(b.kind==='permanent'?'Permanent':b.kind==='timeout'?'Timeout':'Temp ban')+'</b>':'<span class="muted">Active</span>'}</td></tr>`}).join('')}</tbody></table></div>
    <h3 style="margin:24px 0 12px">Player actions</h3>
    <div class="form"><div><label for="pp">Player</label><select id="pp">${playerOpts}</select></div>
    <div><label for="pn">Amount</label><input id="pn" type="number" min="1" value="1000"></div>
    <div><label for="pk">Pack</label><select id="pk">${packOpts}</select></div>
    <div><label for="pc">Card number</label><input id="pc" type="number" min="1" max="${TOTALC()}" value="1"></div></div>
    <div class="acts" style="flex-wrap:wrap"><button class="btn" data-a="coins" type="button">Give coins</button><button class="btn" data-a="take" type="button">Take coins</button><button class="btn" data-a="pack" type="button">Give packs</button><button class="btn" data-a="card" type="button">Give card copies</button><button class="btn ghost" data-a="reset" type="button">Reset account</button></div>
    <h3 style="margin:26px 0 12px">Ban player</h3>
    <div class="form">
      <div><label for="banType">Restriction type</label><select id="banType"><option value="temporary">Temporary ban</option><option value="permanent">Permanent ban</option><option value="timeout">Timeout</option></select></div>
      <div><label for="banDuration">Duration (hours, or minutes for timeout)</label><input id="banDuration" type="number" min="1" max="8760" value="24"></div>
      <div class="full"><label for="banMessage">Custom ban-screen message</label><textarea id="banMessage" rows="3" maxlength="500" placeholder="Enter the message the player will see..."></textarea></div>
      <div class="full"><button class="btn" data-a="ban" type="button" style="background:#a91d32">Ban selected player</button></div>
    </div>
    <h3 style="margin:26px 0 12px">Active bans</h3>
    <div id="banList">${active.length?active.map(b=>{const p=rows.find(x=>x.id===b.user_id);return `<div class="cmd"><div><b>${esc(p?p.name:'Unknown player')}</b><div class="muted tiny">${b.kind==='permanent'?'Permanent ban':b.kind==='timeout'?'Timeout':'Temporary ban'} · ${b.expires_at?'Ends '+new Date(b.expires_at).toLocaleString():'No expiry'}<br>${esc(b.message||'')}</div></div><button class="btn ghost" data-unban="${b.user_id}" type="button">Unban</button></div>`}).join(''):'<p class="muted">No active bans.</p>'}</div>
    <div class="log" id="log">Choose a player and an action.</div>`;
    const L=t=>{const x=el.querySelector('#log');if(x)x.textContent=t};
    el.querySelector('.acts').onclick=async e=>{const b=e.target.closest('button[data-a]');if(!b)return;
      const target=el.querySelector('#pp').value,name=el.querySelector('#pp').selectedOptions[0].textContent,n=Math.max(1,parseInt(el.querySelector('#pn').value)||1),a=b.dataset.a;let msg;
      if(a==='coins')msg={t:'coins',n};else if(a==='take')msg={t:'coins',n:-n};
      else if(a==='pack')msg={t:'pack',p:el.querySelector('#pk').value,n};
      else if(a==='card'){const id=(parseInt(el.querySelector('#pc').value)||1)-1;if(id<0||id>=TOTALC())return L('Card numbers run 1 to '+TOTALC());msg={t:'card',id,n}}
      else if(a==='reset')msg={t:'reset'};
      else if(a==='ban'){
        const kind=el.querySelector('#banType').value,duration=Math.max(1,parseInt(el.querySelector('#banDuration').value)||1),message=el.querySelector('#banMessage').value.trim();
        if(target===ME.key)return L('You cannot ban your own admin account.');
        if(!confirm('Apply '+kind+' to '+name+'?'))return;
        b.disabled=true;const err=await SB.setBan(target,kind,duration,message);b.disabled=false;
        if(err)return L('Ban failed: '+err);
        L('Restriction applied to '+name+'.');return aPlyOnline(el);
      }
      const err=await SB.sendInbox(target,msg);L(err?'Failed: '+err:'Sent to '+name);
    };
    el.querySelector('#banType').onchange=e=>{el.querySelector('#banDuration').disabled=e.target.value==='permanent';el.querySelector('#banDuration').parentElement.querySelector('label').textContent=e.target.value==='timeout'?'Duration (minutes)':'Duration (hours)'};
    el.querySelector('#banList').onclick=async e=>{const b=e.target.closest('button[data-unban]');if(!b)return;if(!confirm('Unban this player?'))return;b.disabled=true;const err=await SB.removeBan(b.dataset.unban);if(err){b.disabled=false;L('Unban failed: '+err)}else{L('Player unbanned.');aPlyOnline(el)}};
  }).catch(err=>{el.innerHTML='<p class="muted">Could not load players: '+esc(err&&err.message||'unknown error')+'</p>'});
}
