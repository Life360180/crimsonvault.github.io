/* Online admin tools: player management and account restrictions. */
function aPlyOnline(el){
  el.innerHTML='<p class="muted">Loading players and account restrictions...</p>';
  Promise.all([SB.listProfiles('val'),SB.listBans()]).then(([rows,bans])=>{
    const active=bans.filter(b=>!b.expires_at||new Date(b.expires_at).getTime()>Date.now());
    const banMap=new Map(active.map(b=>[b.user_id,b]));
    const packOpts=PK.map(p=>'<option>'+p+'</option>').join('');
    const playerOpts=rows.map(r=>'<option value="'+r.id+'" '+(r.id===ME.key?'selected':'')+'>'+esc(r.name)+'</option>').join('');
    el.innerHTML=`<p class="muted">Manage player accounts. Bans are checked at sign-in and while online. Admin accounts are protected.</p>
    <div class="tbw"><table class="pl"><thead><tr><th>Player</th><th>Collection value</th><th>Unique</th><th>Packs opened</th><th>Status</th></tr></thead><tbody>${rows.map(r=>{const b=banMap.get(r.id);return `<tr><td>${esc(r.name)}${r.id===ME.key?' (you)':''}</td><td>${fmt(r.val||0)}</td><td>${fmt(r.uniq||0)}</td><td>${fmt(r.opened||0)}</td><td>${b?'<b style="color:#ff687b">'+(b.kind==='permanent'?'Permanent':b.kind==='timeout'?'Timeout':'Temp ban')+'</b>':'<span class="muted">Active</span>'}</td></tr>`}).join('')}</tbody></table></div>
    <h3 style="margin:24px 0 12px">Player actions</h3>
    <div class="form"><div><label for="pp">Player</label><select id="pp">${playerOpts}</select></div>
    <div><label for="pn">Amount</label><input id="pn" type="number" min="1" value="1000"></div>
    <div><label for="pk">Pack</label><select id="pk">${packOpts}</select></div>
    <div><label for="pc">Card number</label><input id="pc" type="number" min="1" max="${TOTALC()}" value="1"></div></div>
    <div class="acts" style="flex-wrap:wrap"><button class="btn" data-a="coins" type="button">Give coins</button><button class="btn" data-a="take" type="button">Take coins</button><button class="btn" data-a="pack" type="button">Give packs</button><button class="btn" data-a="card" type="button">Give card copies</button><button class="btn ghost" data-a="reset" type="button">Reset account</button></div>
    <h3 style="margin:26px 0 12px">Player inventory</h3>
    <p class="muted tiny">Inspect cards, printed cards, packs and coins. Transfer items to your admin inventory, or sell card copies to the player for their normal sell value.</p>
    <button class="btn" data-inv-load type="button">View selected player's inventory</button>
    <div id="inventoryPanel" style="margin-top:14px"><p class="muted">Choose a player, then load their inventory.</p></div>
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
    const loadInventory=async()=>{
      const target=el.querySelector('#pp').value,panel=el.querySelector('#inventoryPanel');
      panel.innerHTML='<p class="muted">Loading inventory...</p>';
      try{
        const result=await SB.adminInventory('view',target),d=result.data||{},inv=d.inv||{},printed=d.printed||{},packs=d.packs||{};
        let html=`<div class="cmd"><b>${esc(result.name||'Player')} — Inventory</b><span class="muted">${fmt(d.coins||0)} coins · ${fmt(Object.values(inv).reduce((a,n)=>a+(+n||0),0)+Object.values(printed).reduce((a,n)=>a+(+n||0),0))} cards</span></div>`;
        const cardRows=(map,type,label)=>Object.entries(map).filter(([id,n])=>(+n||0)>0).sort((a,b)=>+a[0]-+b[0]).map(([id,n])=>{
          const num=+id,name=cardName(num),rar=RARS[cardRar(num)].k,price=sellValue(num);
          return `<div class="cmd"><div style="min-width:0"><b>${esc(name)}</b><div class="muted tiny">${esc(rar)} · #${num+1} · ${fmt(n)} cop${+n===1?'y':'ies'} · Sell value ${fmt(price)} each · ${label}</div></div><div class="acts" style="flex-wrap:wrap"><button class="btn ghost" data-inv-action="transfer_card" data-type="${type}" data-item="${num}" data-count="${n}" type="button">Send to me</button><button class="btn ghost" data-inv-action="sell_card" data-type="${type}" data-item="${num}" data-count="${n}" data-price="${price}" type="button">Sell for ${fmt(price)}</button></div></div>`;
        }).join('');
        const normal=cardRows(inv,'inv','Inventory'),prints=cardRows(printed,'printed','Printed');
        html+='<h4>Cards</h4>'+(normal||'<p class="muted tiny">No regular cards.</p>')+'<h4 style="margin-top:16px">Printed cards</h4>'+(prints||'<p class="muted tiny">No printed cards.</p>');
        html+='<h4 style="margin-top:16px">Packs</h4>';
        const packRows=Object.entries(packs).filter(([k,n])=>(+n||0)>0).map(([k,n])=>`<div class="cmd"><div><b>${esc(k)}</b><div class="muted tiny">${fmt(n)} pack(s)</div></div><button class="btn ghost" data-inv-action="transfer_pack" data-item="${esc(k)}" data-count="${n}" type="button">Send to me</button></div>`).join('');
        html+=packRows||'<p class="muted tiny">No packs.</p>';
        panel.innerHTML=html;
      }catch(err){panel.innerHTML='<p class="err">Could not load inventory: '+esc(err&&err.message||'unknown error')+'</p>'}
    };
    el.onclick=async e=>{
      const invBtn=e.target.closest('button[data-inv-load],button[data-inv-action]');
      if(invBtn){
        if(invBtn.hasAttribute('data-inv-load')){await loadInventory();return}
        const action=invBtn.dataset.invAction,target=el.querySelector('#pp').value,item=invBtn.dataset.item,type=invBtn.dataset.type||null,count=Math.max(1,parseInt(invBtn.dataset.count)||1),price=Math.max(0,parseInt(invBtn.dataset.price)||0);
        const amountRaw=prompt('How many? (1–'+count+')',String(count));if(amountRaw===null)return;
        const amount=Math.max(1,Math.min(count,parseInt(amountRaw)||0));if(!amount)return;
        const label=action==='transfer_pack'?'transfer pack(s) to your account':action==='transfer_card'?'transfer card copies to your account':'sell card copies to the player';
        if(!confirm('Confirm '+label+'?'))return;
        invBtn.disabled=true;
        try{await SB.adminInventory(action,target,type,item,amount,price);L('Inventory updated successfully.');await loadInventory()}
        catch(err){L('Inventory action failed: '+(err&&err.message||err));invBtn.disabled=false}
        return;
      }
      const b=e.target.closest('button[data-a]');if(!b)return;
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

function aAdminInventory(el){
  el.innerHTML='<p class="muted">Select a player, then open their inventory in a separate window.</p>';
  SB.listProfiles('val').then(rows=>{
    el.innerHTML=`<div class="form"><div class="full"><label for="adminInvPlayer">Player account</label><select id="adminInvPlayer">${rows.map(r=>'<option value="'+r.id+'">'+esc(r.name)+'</option>').join('')}</select></div></div>
    <button class="btn" id="adminInvOpen" type="button">Open selected player's inventory</button>`;
    const open=()=>{
      const old=document.getElementById('cvAdminInvModal');if(old)old.remove();
      const modal=document.createElement('div');modal.id='cvAdminInvModal';
      modal.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(4,5,12,.86);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:18px;';
      modal.innerHTML=`<section style="width:min(920px,100%);max-height:90vh;overflow:auto;background:var(--panel,#17151b);border:1px solid rgba(255,255,255,.13);border-radius:18px;padding:20px;box-shadow:0 24px 90px #000b;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;position:sticky;top:-20px;background:var(--panel,#17151b);padding:4px 0 14px;z-index:2;border-bottom:1px solid rgba(255,255,255,.1)">
          <div><h2 id="cvInvTitle" style="margin:0">Player inventory</h2><p class="muted tiny" style="margin:4px 0 0">Cards, printed cards, packs and account balance</p></div>
          <button class="btn ghost" id="cvInvClose" type="button" aria-label="Close inventory">✕ Close</button>
        </div>
        <div id="cvInvBody" style="padding-top:12px"><p class="muted">Loading inventory...</p></div>
      </section>`;
      document.body.appendChild(modal);
      const close=()=>modal.remove();
      modal.querySelector('#cvInvClose').onclick=close;
      modal.addEventListener('click',e=>{if(e.target===modal)close()});
      const panel=modal.querySelector('#cvInvBody');
      const load=async()=>{
        panel.innerHTML='<p class="muted">Loading inventory...</p>';
        try{
          const target=el.querySelector('#adminInvPlayer').value;
          const result=await SB.adminInventory('view',target),d=result.data||{},maps=[['Cards','inv'],['Printed cards','printed']];
          modal.querySelector('#cvInvTitle').textContent=(result.name||'Player')+' — Inventory';
          let html='<div class="cmd"><b>Wallet</b><span>'+fmt(d.coins||0)+' coins</span></div>';
          for(const [heading,key] of maps){
            const entries=Object.entries(d[key]||{}).filter(([id,n])=>(+n||0)>0).sort((a,b)=>+a[0]-+b[0]);
            html+='<h3 style="margin:22px 0 10px">'+heading+'</h3>';
            html+=entries.length?entries.map(([id,n])=>{
              const num=+id,price=sellValue(num);
              return '<div class="cmd"><div style="min-width:0"><b>'+esc(cardName(num))+'</b><div class="muted tiny">#'+(num+1)+' · '+fmt(n)+' copies · '+fmt(price)+' coins each</div></div><div class="acts" style="flex-wrap:wrap"><button class="btn ghost" data-action="transfer_card" data-type="'+key+'" data-id="'+num+'" data-count="'+n+'">Send to me</button><button class="btn ghost" data-action="sell_card" data-type="'+key+'" data-id="'+num+'" data-count="'+n+'" data-price="'+price+'">Sell</button></div></div>';
            }).join(''):'<p class="muted tiny">No items.</p>';
          }
          const packs=Object.entries(d.packs||{}).filter(([id,n])=>(+n||0)>0);
          html+='<h3 style="margin:22px 0 10px">Packs</h3>'+(packs.length?packs.map(([id,n])=>'<div class="cmd"><div><b>'+esc(id)+'</b><div class="muted tiny">'+fmt(n)+' pack(s)</div></div><button class="btn ghost" data-action="transfer_pack" data-id="'+esc(id)+'" data-count="'+n+'">Send to me</button></div>').join(''):'<p class="muted tiny">No packs.</p>');
          panel.innerHTML=html;
        }catch(e){panel.innerHTML='<p class="err">Could not load inventory: '+esc(e.message||e)+'</p>'}
      };
      panel.onclick=async e=>{
        const b=e.target.closest('button[data-action]');if(!b)return;
        const count=+b.dataset.count||1,raw=prompt('How many? (1–'+count+')',String(count));if(raw===null)return;
        const amount=Math.max(1,Math.min(count,parseInt(raw)||0));if(!amount)return;
        if(!confirm(b.dataset.action==='sell_card'?'Sell these copies to the player?':'Transfer these items to your admin account?'))return;
        b.disabled=true;
        try{await SB.adminInventory(b.dataset.action,el.querySelector('#adminInvPlayer').value,b.dataset.type||null,b.dataset.id,amount,+b.dataset.price||0);await load()}
        catch(e){alert('Action failed: '+(e.message||e));b.disabled=false}
      };
      load();
    };
    el.querySelector('#adminInvOpen').onclick=open;
  }).catch(e=>{el.innerHTML='<p class="err">Could not load players: '+esc(e.message||e)+'</p>'});
}
