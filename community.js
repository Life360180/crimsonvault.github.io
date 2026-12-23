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
  root.innerHTML=sec('Marketplace','Your card marketplace and collector community')+'<div class="marketplace-hub"><div class="marketplace-feature live"><span class="marketplace-icon">'+ic('cards')+'</span><div><b>Card Showcase</b><small>Share cards, post captions, like and comment.</small></div><em>LIVE</em></div><div class="marketplace-feature"><span class="marketplace-icon">'+ic('gavel')+'</span><div><b>Card Auctions</b><small>Secure bidding and card transfers are being built next.</small></div><em>IN DEVELOPMENT</em></div><div class="marketplace-feature"><span class="marketplace-icon">'+ic('swap-horizontal')+'</span><div><b>Player Trades</b><small>Direct card swaps are planned for the marketplace.</small></div><em>IN DEVELOPMENT</em></div></div>'+'<div class="panel community-compose"><h3>Share a card</h3><p class="muted tiny">Choose a card you own and add a caption.</p>'+
    (owned.length?'<form id="communityPostForm"><label for="communityCard">Your card</label><select id="communityCard" required>'+owned.map(([id,n])=>'<option value="'+id+'">'+esc(cardName(+id))+' · #'+(+id+1)+' · x'+n+'</option>').join('')+'</select><label for="communityCaption">Caption</label><input id="communityCaption" maxlength="240" placeholder="Finally pulled this one..."><button class="btn gold" type="submit">'+ic('send')+'Post to community</button></form>':'<div class="muted tiny">You need a card in your inventory before you can share one.</div>')+'</div><div id="communityFeed" class="community-feed"><div class="empty">'+ic('loading')+'<b>Loading community...</b></div></div>';
  const feed=$('#communityFeed');
  const refresh=async()=>{
    try{
      const posts=await SB.listCommunity();
      if(!posts.length){feed.innerHTML='<div class="empty">'+ic('cards')+'<b>No posts yet.</b><span>Be the first to show off a card.</span></div>';return}
      feed.innerHTML=posts.map(p=>'<article class="community-post" data-post="'+p.id+'"><div class="community-post-head"><span class="av">'+esc((p.author||'?').slice(0,1))+'</span><div class="community-author"><b>'+esc(p.author)+'</b><small class="muted">'+communityTime(p.created_at)+'</small></div>'+(p.user_id===ME.key?'<button class="link community-delete" data-delete="'+p.id+'" type="button" aria-label="Delete post">'+ic('delete-outline')+'</button>':'')+'</div><div class="community-card">'+cardHTML(p.card_id,0,'static')+'</div>'+(p.caption?'<p class="community-caption">'+esc(p.caption)+'</p>':'')+'<div class="community-actions"><button class="btn ghost sm" data-like="'+p.id+'" data-liked="'+(p.liked?'1':'0')+'" type="button">'+ic(p.liked?'heart':'heart-outline')+(p.liked?'Liked':'Like')+' · '+p.likes+'</button><span class="muted tiny">'+p.comments.length+' comments</span></div><div class="community-comments">'+p.comments.map(c=>'<div class="community-comment"><b>'+esc(c.author)+'</b><span>'+esc(c.body)+'</span>'+(c.mine?'<button class="link" data-delete-comment="'+c.id+'" type="button" aria-label="Delete comment">'+ic('close')+'</button>':'')+'</div>').join('')+'</div><form class="community-comment-form" data-comment="'+p.id+'"><input maxlength="300" aria-label="Write a comment" placeholder="Write a comment..." required><button class="btn sm" type="submit">Send</button></form></article>').join('');
    }catch(e){feed.innerHTML='<div class="empty">'+ic('alert-circle-outline')+'<b>Could not load the community.</b><span>'+esc(e.message||'Try again in a moment.')+'</span></div>'}
  };
  await refresh();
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
