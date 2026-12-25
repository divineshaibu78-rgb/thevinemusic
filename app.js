(() => {
  "use strict";
  const APP = "thevinemusic";
  const $ = s => document.querySelector(s);
  const audio = $("#audio");
  const state = {host:"",tracks:[],visible:[],queue:[],index:-1,query:"",tab:"home",shuffle:false,favorites:read("thevine:favorites"),downloads:read("thevine:downloads")};
  let searchTimer, searchSequence = 0;
  function read(key){try{return JSON.parse(localStorage.getItem(key))||[]}catch{return[]}}
  function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch(e){console.warn(e)}}
  function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
  function art(t){return t?.artwork?.["480x480"]||t?.artwork?.["150x150"]||t?.user?.profile_picture?.["150x150"]||""}
  function artist(t){return t?.user?.name||t?.user?.handle||"Unknown artist"}
  function trackUrl(t){return t?.permalink||"https://audius.co"}
  // Audius Discovery Provider routes are versioned under /v1.
  function api(path){return state.host+"/v1"+path+(path.includes("?")?"&":"?")+"app_name="+APP}
  async function request(path){
    const response=await fetch(api(path));
    if(!response.ok)throw new Error("Audius returned "+response.status);
    const json=await response.json();
    return Array.isArray(json.data)?json.data:[];
  }
  async function init(){
    try{
      const response=await fetch("https://api.audius.co");
      if(!response.ok)throw new Error("Audius host directory unavailable ("+response.status+")");
      const payload=await response.json(),hosts=payload.data||payload;
      if(!Array.isArray(hosts)||!hosts.length)throw new Error("No Audius API hosts found");
      const chosen=hosts[Math.floor(Math.random()*hosts.length)];
      state.host=(typeof chosen==="string"?chosen:chosen?.url||chosen?.host||"").replace(/\/$/,"");
      if(!state.host)throw new Error("Audius returned an invalid API host");
      state.tracks=await request("/tracks/trending");
      if(!state.tracks.length)throw new Error("No trending tracks returned");
      state.queue=[...state.tracks];render();renderFeatured(state.tracks[0]);
      $("#statusMessage").textContent="";
    }catch(error){
      console.error(error);
      $("#trackRows").innerHTML='<tr><td colspan="6" class="empty">Could not load tracks. Please refresh to try again.</td></tr>';
      $("#trackGrid").innerHTML='<p class="empty">Could not load tracks right now.</p>';
      $("#trackCount").textContent="Music unavailable";
      $("#statusMessage").textContent="Audius could not be reached. "+error.message;
    }
  }
  function renderFeatured(t){
    if(!t)return;
    $("#featured").innerHTML='<div class="featured-copy"><span class="eyebrow">TRENDING ON AUDIUS</span><div class="featured-track">'+(art(t)?'<img src="'+esc(art(t))+'" alt="">':"")+'<div><h3>'+esc(t.title)+'</h3><p>'+esc(artist(t))+'</p><button data-play="'+esc(t.id)+'">▶ &nbsp; Play featured</button></div></div></div><div class="featured-art">❧</div>';
  }
  function filtered(){
    let list=[...state.tracks];
    if(state.tab==="favorites")list=list.filter(t=>state.favorites.includes(String(t.id)));
    if(state.tab==="downloads")list=list.filter(t=>state.downloads.includes(String(t.id)));
    if(state.query)list=list.filter(t=>[t.title,artist(t),t.genre,t.tags].join(" ").toLowerCase().includes(state.query));
    return list;
  }
  function render(){
    state.visible=filtered();
    $("#trackGrid").innerHTML=state.visible.slice(0,10).map(t=>'<article class="track-card"><div class="cover-wrap">'+(art(t)?'<img loading="lazy" src="'+esc(art(t))+'" alt="'+esc(t.title)+' cover">':"")+'<button class="cover-play" data-play="'+esc(t.id)+'">▶</button></div><h3>'+esc(t.title)+'</h3><p>'+esc(artist(t))+'</p><div class="card-foot"><span>'+esc(t.genre||"Various")+'</span><button class="icon-btn '+(state.favorites.includes(String(t.id))?"selected":"")+'" data-fav="'+esc(t.id)+'">♥</button></div></article>').join("")||'<p class="empty">No tracks found here yet.</p>';
    $("#trackRows").innerHTML=state.visible.map(row).join("")||'<tr><td colspan="6" class="empty">No tracks match this search. Try another title or artist.</td></tr>';
    $("#listTitle").textContent=({home:"Trending tracks",search:"Search results",favorites:"Your favorites",downloads:"Download history"})[state.tab];
    $("#homeSection").hidden=state.tab==="downloads"||state.tab==="favorites";
    $("#featuredSection").hidden=state.tab!=="home";
    $("#trackCount").textContent=state.visible.length+" tracks";
  }
  function row(t){
    const id=esc(t.id),liked=state.favorites.includes(String(t.id));
    return '<tr><td><div class="track-cell">'+(art(t)?'<img loading="lazy" src="'+esc(art(t))+'" alt="">':'<div class="player-art">❧</div>')+'<div><strong>'+esc(t.title)+'<span class="badge-audius">via Audius</span></strong><a href="'+esc(trackUrl(t))+'" target="_blank" rel="noopener">'+esc(artist(t))+' ↗</a></div></div></td><td>'+esc(artist(t))+'</td><td class="genre">'+esc(t.genre||"—")+'</td><td><button class="play-row" data-play="'+id+'">▶</button></td><td><button class="icon-btn '+(liked?"selected":"")+'" data-fav="'+id+'">'+(liked?"♥":"♡")+'</button></td><td>'+(t.downloadable===true?'<a class="download-link" href="'+esc(api("/tracks/"+encodeURIComponent(t.id)+"/download"))+'" target="_blank" rel="noopener" data-download="'+id+'">↓</a>':'<span class="stream-only">Stream only</span>')+'</td></tr>';
  }
  async function searchTracks(raw){
    const query=raw.trim().toLowerCase();state.query=query;
    const seq=++searchSequence;
    if(query.length<2){render();$("#statusMessage").textContent="Type at least 2 characters to search Audius.";return}
    $("#statusMessage").textContent="Searching Audius…";
    try{
      const results=await request("/tracks/search?query="+encodeURIComponent(raw.trim())+"&limit=50");
      if(seq!==searchSequence)return;
      const merged=new Map(state.tracks.map(t=>[String(t.id),t]));
      results.forEach(t=>merged.set(String(t.id),t));
      state.tracks=[...merged.values()];
      render();
      $("#statusMessage").textContent=results.length?results.length+" Audius results for “"+raw.trim()+"”.":"No Audius tracks found for “"+raw.trim()+"”. Try another spelling.";
    }catch(error){
      if(seq!==searchSequence)return;
      console.error(error);render();
      $("#statusMessage").textContent="Audius search failed ("+error.message+"). Please try again.";
    }
  }
  function playTrack(t){
    if(!t)return;
    state.queue=state.visible.length?[...state.visible]:[...state.tracks];
    state.index=state.queue.findIndex(x=>String(x.id)===String(t.id));
    if(state.index<0){state.queue.unshift(t);state.index=0}
    audio.src=api("/tracks/"+encodeURIComponent(t.id)+"/stream");
    audio.play().then(()=>updatePlayer(t)).catch(e=>{$("#statusMessage").textContent="This track could not be played.";console.error(e)});
  }
  function updatePlayer(t){
    $("#playerTitle").textContent=t.title||"Unknown track";$("#playerArtist").textContent=artist(t);
    $("#playerArt").innerHTML=art(t)?'<img src="'+esc(art(t))+'" alt="">':"❧";
    $("#playerTrackLink").href=trackUrl(t);$("#quickDownload").disabled=t.downloadable!==true;
    $("#playBtn").textContent=audio.paused?"▶":"Ⅱ";
  }
  function favorite(id){
    id=String(id);state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];
    save("thevine:favorites",state.favorites);render();
  }
  function recordDownload(id){
    id=String(id);state.downloads=[id,...state.downloads.filter(x=>x!==id)];
    save("thevine:downloads",state.downloads);render();
  }
  function switchTab(tab){
    state.tab=tab;document.querySelectorAll("[data-tab]").forEach(el=>el.classList.toggle("active",el.dataset.tab===tab));
    render();
  }
  function time(s){return Number.isFinite(s)?Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0"):"0:00"}
  function next(direction=1){
    if(!state.queue.length)return;
    if(state.shuffle&&direction===1)state.index=Math.floor(Math.random()*state.queue.length);
    else state.index=(state.index+direction+state.queue.length)%state.queue.length;
    const t=state.queue[state.index];audio.src=api("/tracks/"+encodeURIComponent(t.id)+"/stream");
    audio.play().then(()=>updatePlayer(t)).catch(()=>{$("#statusMessage").textContent="Unable to play the next track."});
  }
  document.addEventListener("click",e=>{
    const tab=e.target.closest("[data-tab]");if(tab){switchTab(tab.dataset.tab);return}
    const p=e.target.closest("[data-play]");if(p){playTrack(state.tracks.find(t=>String(t.id)===p.dataset.play));return}
    const f=e.target.closest("[data-fav]");if(f){favorite(f.dataset.fav);return}
    const d=e.target.closest("[data-download]");if(d)recordDownload(d.dataset.download);
  });
  $("#searchInput").addEventListener("input",e=>{
    if(state.tab!=="search")switchTab("search");
    clearTimeout(searchTimer);const value=e.target.value;
    state.query=value.trim().toLowerCase();render();
    searchTimer=setTimeout(()=>searchTracks(value),300);
  });
  $("#playBtn").addEventListener("click",()=>{if(!audio.src){playTrack(state.visible[0]||state.tracks[0]);return}audio.paused?audio.play():audio.pause()});
  audio.addEventListener("play",()=>{$("#playBtn").textContent="Ⅱ";const t=state.queue[state.index];if(t)updatePlayer(t)});
  audio.addEventListener("pause",()=>$("#playBtn").textContent="▶");
  audio.addEventListener("timeupdate",()=>{$("#currentTime").textContent=time(audio.currentTime);$("#seekBar").value=audio.duration?audio.currentTime/audio.duration*100:0});
  audio.addEventListener("loadedmetadata",()=>$("#duration").textContent=time(audio.duration));
  audio.addEventListener("ended",()=>next());
  $("#seekBar").addEventListener("input",e=>{if(audio.duration)audio.currentTime=Number(e.target.value)/100*audio.duration});
  $("#volumeBar").addEventListener("input",e=>audio.volume=Number(e.target.value));
  audio.volume=.8;
  $("#prevBtn").addEventListener("click",()=>audio.currentTime>3?audio.currentTime=0:next(-1));
  $("#nextBtn").addEventListener("click",()=>next());
  $("#shuffleBtn").addEventListener("click",()=>{state.shuffle=!state.shuffle;$("#shuffleBtn").classList.toggle("selected",state.shuffle)});
  $("#quickDownload").addEventListener("click",()=>{
    const t=state.queue[state.index];if(!t||t.downloadable!==true)return;
    const a=document.createElement("a");a.href=api("/tracks/"+encodeURIComponent(t.id)+"/download");a.target="_blank";a.rel="noopener";a.click();recordDownload(t.id);
  });
  // Jamendo placeholder: future integration needs a client ID and must honor
  // audiodownload_allowed and Jamendo's attribution/licensing requirements.
  // Jamendo is intentionally not integrated for this launch.
  window.addEventListener("keydown",e=>{if(e.key==="/"&&!["INPUT","TEXTAREA"].includes(document.activeElement.tagName)){e.preventDefault();$("#searchInput").focus()}});
  init();
})();