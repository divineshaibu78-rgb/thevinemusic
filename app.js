(() => {
  "use strict";
  const APP = "thevinemusic";
  const API_APP = "thevinemusic";
  const $ = (s) => document.querySelector(s);
  const audio = $("#audio");
  const state = { host: "", tracks: [], visible: [], queue: [], index: -1, query: "", tab: "home", shuffle: false, favorites: readStore("thevine:favorites", []), downloads: readStore("thevine:downloads", []) };
  function readStore(key, fallback) { try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : fallback; } catch { return fallback; } }
  function saveStore(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { console.warn("Storage unavailable", error); } }
  function esc(value = "") { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function art(track) { return track?.artwork?.['480x480'] || track?.artwork?.['150x150'] || track?.user?.profile_picture?.['150x150'] || ""; }
  function artist(track) { return track?.user?.name || track?.user?.handle || "Unknown artist"; }
  function trackUrl(track) { return track?.permalink || (track?.id ? "https://audius.co"+(track.user?.handle ? "/"+encodeURIComponent(track.user.handle)+"/"+encodeURIComponent(track.title || "track") : "") : "https://audius.co"); }
  function api(path) { return `${state.host}${path}${path.includes("?") ? "&" : "?"}app_name=${API_APP}`; }
  async function request(path) {
    const response = await fetch(api(path));
    if (!response.ok) throw new Error(`Audius returned ${response.status}`);
    const json = await response.json();
    return json.data ?? [];
  }
  async function init() {
    try {
      const directory = await fetch("https://api.audius.co");
      if (!directory.ok) throw new Error("Audius host directory unavailable");
      const payload = await directory.json();
      const hosts = payload.data || payload;
      if (!Array.isArray(hosts) || !hosts.length) throw new Error("No Audius API hosts found");
      state.host = hosts[Math.floor(Math.random() * hosts.length)].replace(/\/$/, "");
      const trending = await request("/tracks/trending");
      state.tracks = Array.isArray(trending) ? trending : [];
      if (!state.tracks.length) throw new Error("No trending tracks returned");
      state.queue = [...state.tracks];
      render();
      renderFeatured(state.tracks[0]);
      $("#statusMessage").textContent = "";
      $("#trackCount").textContent = `${state.tracks.length} tracks to explore`;
    } catch (error) {
      console.error(error);
      $("#trackRows").innerHTML = '<tr><td colspan="6" class="empty">Could not load tracks. Please refresh to try again.</td></tr>';
      $("#trackGrid").innerHTML = '<p class="empty">Could not load tracks right now.</p>';
      $("#trackCount").textContent = "Music unavailable";
      $("#statusMessage").textContent = "Audius could not be reached. Check your connection and try again.";
    }
  }
  function renderFeatured(track) {
    if (!track) return;
    const cover = art(track);
    $("#featured").innerHTML = `<div class="featured-copy"><span class="eyebrow">TRENDING ON AUDIUS</span><div class="featured-track">${cover ? `<img src="${esc(cover)}" alt="">` : ""}<div><h3>${esc(track.title)}</h3><p>${esc(artist(track))}</p><button data-play="${esc(track.id)}">▶ &nbsp; Play featured</button></div></div></div><div class="featured-art">❧</div>`;
  }
  function filteredTracks() {
    let list = [...state.tracks];
    if (state.tab === "favorites") list = list.filter(t => state.favorites.includes(String(t.id)));
    if (state.tab === "downloads") list = list.filter(t => state.downloads.includes(String(t.id)));
    if (state.query) list = list.filter(t => [t.title, artist(t), t.genre, t.tags].join(" ").toLowerCase().includes(state.query));
    return list;
  }
  function render() {
    state.visible = filteredTracks();
    const grid = state.visible.slice(0, 10);
    $("#trackGrid").innerHTML = grid.length ? grid.map(t => `<article class="track-card"><div class="cover-wrap">${art(t) ? `<img loading="lazy" src="${esc(art(t))}" alt="${esc(t.title)} cover">` : ""}<button class="cover-play" data-play="${esc(t.id)}" aria-label="Play ${esc(t.title)}">▶</button></div><h3>${esc(t.title)}</h3><p>${esc(artist(t))}</p><div class="card-foot"><span>${esc(t.genre || "Various")}</span><button class="icon-btn ${state.favorites.includes(String(t.id)) ? "selected" : ""}" data-fav="${esc(t.id)}" aria-label="Toggle favorite">♥</button></div></article>`).join("") : '<p class="empty">No tracks found here yet.</p>';
    $("#trackRows").innerHTML = state.visible.length ? state.visible.map(row).join("") : '<tr><td colspan="6" class="empty">No tracks match this view. Try another search or tab.</td></tr>';
    $("#listTitle").textContent = ({home:"Trending tracks",search:"Search results",favorites:"Your favorites",downloads:"Download history"})[state.tab];
    $("#homeSection").hidden = state.tab === "downloads" || state.tab === "favorites";
    $("#featuredSection").hidden = state.tab !== "home";
    $("#trackCount").textContent = `${state.visible.length} tracks`;
  }
  function row(t) {
    const id = esc(t.id), liked = state.favorites.includes(String(t.id)), canDownload = t.downloadable === true;
    return `<tr><td><div class="track-cell">${art(t) ? `<img loading="lazy" src="${esc(art(t))}" alt="">` : '<div class="player-art">❧</div>'}<div><strong>${esc(t.title)}<span class="badge-audius">via Audius</span></strong><a href="${esc(trackUrl(t))}" target="_blank" rel="noopener">${esc(artist(t))} ↗</a></div></div></td><td>${esc(artist(t))}</td><td class="genre">${esc(t.genre || "—")}</td><td><button class="play-row" data-play="${id}" aria-label="Play">▶</button></td><td><button class="icon-btn ${liked ? "selected" : ""}" data-fav="${id}" aria-label="Favorite">${liked ? "♥" : "♡"}</button></td><td>${canDownload ? `<a class="download-link" href="${esc(api("/tracks/"+encodeURIComponent(t.id)+"/download"))}" download target="_blank" rel="noopener" data-download="${id}" aria-label="Download">↓</a>` : '<span class="stream-only">Stream only</span>'}</td></tr>`;
  }
  async function searchTracks(query) {
    state.query = query.trim().toLowerCase();
    if (state.tab === "search" && query.trim().length >= 2) {
      try {
        const results = await request("/tracks/search?query="+encodeURIComponent(query.trim()));
        const merged = new Map(state.tracks.map(t => [String(t.id), t]));
        for (const track of results) merged.set(String(track.id), track);
        state.tracks = [...merged.values()];
      } catch (error) { $("#statusMessage").textContent = "Search is temporarily unavailable. Showing matching loaded tracks."; }
    }
    render();
  }
  function playTrack(track) {
    if (!track) return;
    state.queue = state.visible.length ? [...state.visible] : [...state.tracks];
    state.index = state.queue.findIndex(t => String(t.id) === String(track.id));
    if (state.index < 0) { state.queue.unshift(track); state.index = 0; }
    audio.src = api("/tracks/"+encodeURIComponent(track.id)+"/stream");
    audio.play().then(() => updatePlayer(track)).catch(error => { console.error(error); $("#statusMessage").textContent = "This track could not be played. Try another one."; });
  }
  function updatePlayer(track) {
    $("#playerTitle").textContent = track.title || "Unknown track";
    $("#playerArtist").textContent = artist(track);
    $("#playerArt").innerHTML = art(track) ? `<img src="${esc(art(track))}" alt="">` : "❧";
    $("#playerTrackLink").href = trackUrl(track);
    $("#quickDownload").disabled = track.downloadable !== true;
    $("#playBtn").textContent = audio.paused ? "▶" : "Ⅱ";
  }
  function toggleFavorite(id) {
    id = String(id);
    state.favorites = state.favorites.includes(id) ? state.favorites.filter(x => x !== id) : [...state.favorites, id];
    saveStore("thevine:favorites", state.favorites); render();
  }
  function recordDownload(id) {
    id = String(id);
    state.downloads = [id, ...state.downloads.filter(x => x !== id)];
    saveStore("thevine:downloads", state.downloads); render();
  }
  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll("[data-tab]").forEach(el => el.classList.toggle("active", el.dataset.tab === tab));
    if (tab === "search") $("#searchInput").focus();
    render();
  }
  function formatTime(seconds) { if (!Number.isFinite(seconds)) return "0:00"; return Math.floor(seconds/60)+":"+String(Math.floor(seconds%60)).padStart(2,"0"); }
  document.addEventListener("click", event => {
    const tab = event.target.closest("[data-tab]"); if (tab) { switchTab(tab.dataset.tab); return; }
    const play = event.target.closest("[data-play]"); if (play) { const track = state.tracks.find(t => String(t.id) === play.dataset.play); playTrack(track); return; }
    const fav = event.target.closest("[data-fav]"); if (fav) { toggleFavorite(fav.dataset.fav); return; }
    const download = event.target.closest("[data-download]"); if (download) recordDownload(download.dataset.download);
  });
  $("#searchInput").addEventListener("input", event => { switchTab("search"); searchTracks(event.target.value); });
  $("#playBtn").addEventListener("click", () => { if (!audio.src) { playTrack(state.visible[0] || state.tracks[0]); return; } if (audio.paused) audio.play(); else audio.pause(); });
  audio.addEventListener("play", () => { $("#playBtn").textContent = "Ⅱ"; const track = state.queue[state.index]; if (track) updatePlayer(track); });
  audio.addEventListener("pause", () => { $("#playBtn").textContent = "▶"; });
  audio.addEventListener("timeupdate", () => { $("#currentTime").textContent = formatTime(audio.currentTime); $("#seekBar").value = audio.duration ? audio.currentTime/audio.duration*100 : 0; });
  audio.addEventListener("loadedmetadata", () => { $("#duration").textContent = formatTime(audio.duration); });
  audio.addEventListener("ended", () => nextTrack());
  $("#seekBar").addEventListener("input", e => { if (audio.duration) audio.currentTime = Number(e.target.value)/100*audio.duration; });
  $("#volumeBar").addEventListener("input", e => { audio.volume = Number(e.target.value); });
  $("#prevBtn").addEventListener("click", () => { if (audio.currentTime > 3) audio.currentTime = 0; else nextTrack(-1); });
  $("#nextBtn").addEventListener("click", () => nextTrack());
  $("#shuffleBtn").addEventListener("click", () => { state.shuffle = !state.shuffle; $("#shuffleBtn").classList.toggle("selected", state.shuffle); });
  function nextTrack(direction = 1) {
    if (!state.queue.length) return;
    if (state.shuffle && direction === 1) state.index = Math.floor(Math.random()*state.queue.length);
    else state.index = (state.index + direction + state.queue.length) % state.queue.length;
    const track = state.queue[state.index]; audio.src = api("/tracks/"+encodeURIComponent(track.id)+"/stream"); audio.play().then(() => updatePlayer(track)).catch(() => { $("#statusMessage").textContent = "Unable to play the next track."; });
  }
  $("#quickDownload").addEventListener("click", () => {
    const track = state.queue[state.index];
    if (!track || track.downloadable !== true) return;
    const link = document.createElement("a"); link.href = api("/tracks/"+encodeURIComponent(track.id)+"/download"); link.target = "_blank"; link.rel = "noopener"; link.click(); recordDownload(track.id);
  });
  // Future source: Jamendo can be added here. Obtain a client ID and only expose
  // downloads when audiodownload_allowed is true; honor Jamendo's attribution/licensing terms.
  // Jamendo is intentionally not integrated for this launch.
  window.addEventListener("keydown", event => { if (event.key === "/" && !["INPUT","TEXTAREA"].includes(document.activeElement.tagName)) { event.preventDefault(); $("#searchInput").focus(); } });
  init();
})();