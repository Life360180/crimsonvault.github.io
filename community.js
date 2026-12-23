/* Crimson Community: player card showcases, likes and comments. */
function communityTime(s){
  const d=new Date(s),diff=Math.max(0,Date.now()-d.getTime()),m=Math.floor(diff/60000);
  if(m<1)return 'Just now';if(m<60)return m+'m ago';
  const h=Math.floor(m/60);if(h<24)return h+'h ago';
  return Math.floor(h/24)+'d ago';
}
async function vCommunity(){
  const root=$('#view');
  if(!SB_ON||!SB){root.innerHTML=sec('Marketplace','Buy, sell, trade and show off cards')+'<div class="empty">'+ic('cloud-off-outline')+'<b>Community needs an online account.</b><span>Log in while connected to Crimson Vault online mode.</span></div>';return}
  const owned=Object.entries(D().inv||{}).filter(([id,n])=>+n>0&&+id<TOTALC()).sort((a,b)=>cardRar(+b[0])-cardRar(+a[0]));
  root.innerHTML=sec('Marketplace','Buy, sell, trade and show off your cards')+'<div class="marketplace-hub"><div class="marketplace-feature live"><span class="marketplace-icon">'+ic('cards')+'</span><div><b>Card Showcase</b><small>Share cards, captions, likes and comments.</small></div><em>LIVE</em></div><div class="marketplace-feature live"><span class="marketplace-icon">'+ic('gavel')+'</span><div><b>Card Auctions</b><small>List cards and bid with Vault Credits.</small></div><em>LIVE</em></div><div class="marketplace-feature live"><span class="marketplace-icon">'+ic('swap-horizontal')+'</span><div><b>Player Trades</b><small>Send and respond to card swap offers.</small></div><em>LIVE</em></div></div><div class="marketplace-tabs"><button class="btn gold" data-market-tab="auctions" type="button">Auctions</button><button class="btn" data-market-tab="trades" type="button">Player Trades</button><button class="btn" data-market-tab="showcase" type="button">Showcase</button></div><div id="marketPanel"></div>'+'<div class="panel community-compose"><h3>Share a card</h3><p class="muted tiny">Choose a card you own and add a caption.</p>'+
    (owned.length?'<form id="communityPostForm"><label for="communityCard">Your card</label><select id="communityCard" required>'+owned.map(([id,n])=>'<option value="'+id+'">'+esc(cardName(+id))+' · #'+(+id+1)+' · x'+n+'</option>').join('')+'</select><label for="communityCaption">Caption</label><input id="communityCaption" maxlength="240" placeholder="Finally pulled this one..."><button class="btn gold" type="submit">'+ic('send')+'Post to community</button></form>':'<div class="muted tiny">You need a card in your inventory before you can share one.</div>')+'</div><div id="communityFeed" class="community-feed"><div class="empty">'+ic('loading')+'<b>Loading community...</b></div></div>';

  const feed=$('#communityFeed');
  const panel=$('#marketPanel');
  let marketData=null,activeTab='auctions';
  const ownedCards=()=>Object.entries(D().inv||{}).filter(([id,n])=>+n>0&&+id<TOTALC()).sort((a,b)=>+a[0]-+b[0]);
  const cardOptions=()=>ownedCards().map(([id,n])=>'<option value="'+id+'">'+esc(cardName(+id))+' · #'+(+id+1)+' · x'+n+'</option>').join('');
  const refreshMarket=async()=>{
    marketData=await SB.listMarketplace();
    $('#marketPanel').innerHTML='<div class="market-wallet"><span>Vault Credits</span><b>'+fmt(marketData.balance)+'</b><small>Marketplace-only credits. Your regular game coins are unchanged.</small></div>';
    if(activeTab==='auctions')renderAuctions();
    else if(activeTab==='trades')renderTrades();
    else renderShowcase();
  };
  const renderAuctions=()=>{
    const rows=marketData.auctions||[];
    panel.innerHTML='<div class="panel market-create"><h3>List a card for auction</h3><form id="auctionForm"><label>Card to auction</label><select name="card" required>'+cardOptions()+'</select><div class="market-form-row"><div><label>Starting bid (Vault Credits)</label><input name="amount" type="number" min="1" max="100000000" value="100" required></div><div><label>Duration</label><select name="hours"><option value="1">1 hour</option><option value="6">6 hours</option><option value="24" selected>24 hours</option><option value="48">48 hours</option><option value="72">72 hours</option></select></div></div><button class="btn gold" type="submit">List card</button></form></div><h3 class="market-section-title">Live auctions</h3><div class="market-list">'+(rows.length?rows.map(a=>'<article class="market-item"><div class="market-item-card">'+cardHTML(a.card_id,0,'static')+'</div><div class="market-item-info"><b>'+esc(a.seller_name||'Player')+'</b><span>Starting bid: '+fmt(a.starting_bid)+' credits</span><strong>Current bid: '+fmt(a.current_bid||0)+' credits</strong><small>Highest bidder: '+esc(a.bidder_name||'No bids yet')+'</small><small>Ends: '+new Date(a.ends_at).toLocaleString()+'</small>'+(a.seller_id===ME.key?'<button class="btn sm" data-cancel-auction="'+a.id+'" type="button" '+(a.highest_bidder?'disabled':'')+'>Cancel auction</button>':'<form class="market-bid-form" data-bid="'+a.id+'"><input name="amount" type="number" min="'+Math.max(+a.starting_bid,+a.current_bid+1)+'" value="'+Math.max(+a.starting_bid,+a.current_bid+1)+'" required><button class="btn gold sm" type="submit">Bid</button></form>')+'</div></article>').join(''):'<div class="empty"><b>No live auctions yet.</b><span>List the first card!</span></div>')+'</div><h3 class="market-section-title">Your auction history</h3><div class="market-history">'+(marketData.my_auctions||[]).map(a=>'<div class="market-history-row">#'+a.id+' · '+esc(cardName(+a.card_id))+' · '+esc(a.status)+' · '+fmt(a.current_bid)+' credits</div>').join('')+'</div>';
    panel.querySelector('#auctionForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button');b.disabled=true;try{await SB.marketAction('create_auction',{card:+f.card.value,amount:+f.amount.value,hours:+f.hours.value});toast('Auction listed','check-circle');await refreshMarket()}catch(x){toast('Could not list: '+x.message,'alert-circle-outline')}b.disabled=false});
    panel.querySelectorAll('.market-bid-form').forEach(f=>f.addEventListener('submit',async e=>{e.preventDefault();const b=f.querySelector('button');b.disabled=true;try{await SB.marketAction('bid',{id:+f.dataset.bid,amount:+f.amount.value});toast('Bid placed','check-circle');await refreshMarket()}catch(x){toast('Bid failed: '+x.message,'alert-circle-outline')}b.disabled=false}));
    panel.querySelectorAll('[data-cancel-auction]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await SB.marketAction('cancel_auction',{id:+b.dataset.cancelAuction});await refreshMarket();toast('Auction cancelled','check-circle')}catch(x){toast(x.message,'alert-circle-outline');b.disabled=false}});
  };
  const renderTrades=()=>{
    const players=marketData.players||[],cards=ownedCards(),trades=marketData.trades||[];
    panel.innerHTML='<div class="panel market-create"><h3>Offer a card trade</h3><p class="muted tiny">Choose a player, the card you offer, and the card you want in return. Your offered card is held until the trade is accepted, declined or cancelled.</p><form id="tradeForm"><label>Player</label><select name="player" required>'+players.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('')+'</select><label>Your offered card</label><select name="offer" required>'+cardOptions()+'</select><label>Card number you want (shown in their collection)</label><input name="want" type="number" min="1" max="'+TOTALC()+'" value="1" required><button class="btn gold" type="submit" '+(!players.length||!cards.length?'disabled':'')+'>Send trade offer</button></form></div><h3 class="market-section-title">Your trade offers</h3><div class="market-list">'+(trades.length?trades.map(t=>'<article class="market-trade"><div><b>'+esc(t.sender_name)+' → '+esc(t.recipient_name)+'</b><p>Offers: '+esc(cardName(+t.offered_card_id))+' (#'+(+t.offered_card_id+1)+')</p><p>Wants: '+esc(cardName(+t.requested_card_id))+' (#'+(+t.requested_card_id+1)+')</p><small>Status: '+esc(t.status)+'</small></div><div class="market-trade-actions">'+(t.status==='pending'&&t.recipient_id===ME.key?'<button class="btn gold sm" data-accept-trade="'+t.id+'" type="button">Accept</button><button class="btn sm" data-decline-trade="'+t.id+'" type="button">Decline</button>':'')+(t.status==='pending'&&t.sender_id===ME.key?'<button class="btn sm" data-cancel-trade="'+t.id+'" type="button">Cancel</button>':'')+'</div></article>').join(''):'<div class="empty"><b>No trades yet.</b><span>Send a trade offer to another player.</span></div>')+'</div>';
    panel.querySelector('#tradeForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button');b.disabled=true;try{await SB.marketAction('create_trade',{other:f.player.value,card:+f.offer.value,want:+f.want.value-1});toast('Trade offer sent','check-circle');await refreshMarket()}catch(x){toast('Could not send offer: '+x.message,'alert-circle-outline')}b.disabled=false});
    panel.querySelectorAll('[data-accept-trade],[data-decline-trade],[data-cancel-trade]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{if(b.dataset.acceptTrade)await SB.marketAction('respond_trade',{id:+b.dataset.acceptTrade,accept:true});else if(b.dataset.declineTrade)await SB.marketAction('respond_trade',{id:+b.dataset.declineTrade,accept:false});else await SB.marketAction('cancel_trade',{id:+b.dataset.cancelTrade});toast('Trade updated','check-circle');await refreshMarket()}catch(x){toast('Trade failed: '+x.message,'alert-circle-outline');b.disabled=false}});
  };
  const renderShowcase=()=>{panel.innerHTML='';feed.hidden=false};
  const showTab=async tab=>{activeTab=tab;panel.hidden=tab==='showcase';feed.hidden=tab!=='showcase';document.querySelectorAll('[data-market-tab]').forEach(b=>b.classList.toggle('gold',b.dataset.marketTab===tab));if(tab==='showcase')await refresh();else await refreshMarket()};
  document.querySelectorAll('[data-market-tab]').forEach(b=>b.onclick=()=>showTab(b.dataset.marketTab));
  const refresh=async()=>{
    try{
      const posts=await SB.listCommunity();
      if(!posts.length){feed.innerHTML='<div class="empty">'+ic('cards')+'<b>No posts yet.</b><span>Be the first to show off a card.</span></div>';return}
      feed.innerHTML=posts.map(p=>'<article class="community-post" data-post="'+p.id+'"><div class="community-post-head"><span class="av">'+esc((p.author||'?').slice(0,1))+'</span><div class="community-author"><b>'+esc(p.author)+'</b><small class="muted">'+communityTime(p.created_at)+'</small></div>'+(p.user_id===ME.key?'<button class="link community-delete" data-delete="'+p.id+'" type="button" aria-label="Delete post">'+ic('delete-outline')+'</button>':'')+'</div><div class="community-card">'+cardHTML(p.card_id,0,'static')+'</div>'+(p.caption?'<p class="community-caption">'+esc(p.caption)+'</p>':'')+'<div class="community-actions"><button class="btn ghost sm" data-like="'+p.id+'" data-liked="'+(p.liked?'1':'0')+'" type="button">'+ic(p.liked?'heart':'heart-outline')+(p.liked?'Liked':'Like')+' · '+p.likes+'</button><span class="muted tiny">'+p.comments.length+' comments</span></div><div class="community-comments">'+p.comments.map(c=>'<div class="community-comment"><b>'+esc(c.author)+'</b><span>'+esc(c.body)+'</span>'+(c.mine?'<button class="link" data-delete-comment="'+c.id+'" type="button" aria-label="Delete comment">'+ic('close')+'</button>':'')+'</div>').join('')+'</div><form class="community-comment-form" data-comment="'+p.id+'"><input maxlength="300" aria-label="Write a comment" placeholder="Write a comment..." required><button class="btn sm" type="submit">Send</button></form></article>').join('');
    }catch(e){feed.innerHTML='<div class="empty">'+ic('alert-circle-outline')+'<b>Could not load the community.</b><span>'+esc(e.message||'Try again in a moment.')+'</span></div>'}
  };
  if(owned.length){await showTab('auctions')}else{await showTab('auctions')}
  $('#communityPostForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const btn=e.currentTarget.querySelector('button[type="submit"]');btn.disabled=true;
    try{await SB.createCommunityPost(+$('#communityCard').value,$('#communityCaption').value.trim());$('#communityCaption').value='';toast('Card shared with the community','check-circle');await refresh()}
    catch(err){toast('Could not post: '+(err.message||'Try again'),'alert-circle-outline')}
    btn.disabled=false;
  });
  feed.onclick=async e=>{
    const like=e.target.closest('[data-like]'),del=e.target.closest('[data-delete]');
    if(like){try{await SB.toggleCommunityLike(+like.dataset.like,like.dataset.liked==='1');await refresh()}catch(err){toast('Could not update like: '+err.message,'alert-circle-outline')}return}
    if(del){try{await SB.deleteCommunityPost(+del.dataset.delete);await refresh();toast('Post deleted','delete')}catch(err){toast('Could not delete post: '+err.message,'alert-circle-outline')}return}
    const dc=e.target.closest('[data-delete-comment]');if(dc){try{await SB.deleteCommunityComment(+dc.dataset.deleteComment);await refresh();toast('Comment deleted','delete')}catch(err){toast('Could not delete comment: '+err.message,'alert-circle-outline')}}
  };
  feed.onsubmit=async e=>{
    const form=e.target.closest('.community-comment-form');if(!form)return;e.preventDefault();
    const input=form.querySelector('input'),btn=form.querySelector('button');btn.disabled=true;
    try{await SB.addCommunityComment(+form.dataset.comment,input.value.trim());await refresh()}
    catch(err){toast('Could not comment: '+err.message,'alert-circle-outline')}
    btn.disabled=false;
  };
}
