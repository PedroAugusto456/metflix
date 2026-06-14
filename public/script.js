const socket = io();

const loginScreen = document.getElementById('loginScreen');
const roomScreen = document.getElementById('roomScreen');
const joinForm = document.getElementById('joinForm');
const nameInput = document.getElementById('nameInput');
const roomInput = document.getElementById('roomInput');
const randomRoomBtn = document.getElementById('randomRoomBtn');
const roomLabel = document.getElementById('roomLabel');
const statusLabel = document.getElementById('statusLabel');
const copyRoomBtn = document.getElementById('copyRoomBtn');
const videoForm = document.getElementById('videoForm');
const videoUrlInput = document.getElementById('videoUrlInput');
const playBtn = document.getElementById('playBtn');
const pauseBtn = document.getElementById('pauseBtn');
const syncBtn = document.getElementById('syncBtn');
const emptyPlayer = document.getElementById('emptyPlayer');
const htmlVideo = document.getElementById('htmlVideo');
const messages = document.getElementById('messages');
const chatForm = document.getElementById('chatForm');
const chatInput = document.getElementById('chatInput');

let currentRoom = '';
let currentUserName = '';
let currentVideoType = null;
let youtubePlayer = null;
let youtubeReady = false;
let applyingRemoteSync = false;
let lastEmitAt = 0;

function onYouTubeIframeAPIReady() {
  youtubePlayer = new YT.Player('youtubePlayer', {
    width: '100%',
    height: '100%',
    videoId: '',
    playerVars: {
      playsinline: 1,
      rel: 0,
      modestbranding: 1,
      controls: 1,
      origin: window.location.origin
    },
    events: {
      onReady: () => {
        youtubeReady = true;
      },
      onStateChange: handleYoutubeState
    }
  });
}
window.onYouTubeIframeAPIReady = onYouTubeIframeAPIReady;

function generateRoomCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function showRoom() {
  loginScreen.classList.remove('active');
  roomScreen.classList.add('active');
}

function addSystemMessage(text) {
  const div = document.createElement('div');
  div.className = 'system';
  div.textContent = text;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

function addChatMessage(message) {
  const div = document.createElement('div');
  const isMine = normalizeName(message.name) === normalizeName(currentUserName);

  div.className = `message ${isMine ? 'mine' : 'other'}`;
  div.innerHTML = `
    <strong>${isMine ? 'Você' : escapeHtml(message.name)}</strong>
    <p>${escapeHtml(message.text)}</p>
    <small>${escapeHtml(message.time || '')}</small>
  `;

  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

function normalizeName(name) {
  return String(name || '').trim().toLowerCase();
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function parseVideoUrl(url) {
  const trimmed = url.trim();

  const youtubeId = getYoutubeId(trimmed);
  if (youtubeId) {
    return { type: 'youtube', videoId: youtubeId, originalUrl: trimmed };
  }

  if (/\.mp4($|\?)/i.test(trimmed)) {
    return { type: 'mp4', url: trimmed, originalUrl: trimmed };
  }

  return null;
}

function getYoutubeId(url) {
  try {
    const parsed = new URL(url);

    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.replace('/', '').slice(0, 20);
    }

    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.searchParams.get('v')) return parsed.searchParams.get('v').slice(0, 20);
      const shortsMatch = parsed.pathname.match(/\/shorts\/([^/?]+)/);
      if (shortsMatch) return shortsMatch[1].slice(0, 20);
      const embedMatch = parsed.pathname.match(/\/embed\/([^/?]+)/);
      if (embedMatch) return embedMatch[1].slice(0, 20);
    }
  } catch (error) {
    return null;
  }

  return null;
}

function showPlayer(type) {
  emptyPlayer.style.display = 'none';
  document.getElementById('youtubePlayer').style.display = type === 'youtube' ? 'block' : 'none';
  htmlVideo.style.display = type === 'mp4' ? 'block' : 'none';
}

function loadVideo(video) {
  currentVideoType = video.type;
  showPlayer(video.type);

  if (video.type === 'youtube') {
    htmlVideo.pause();
    htmlVideo.removeAttribute('src');
    htmlVideo.load();

    const start = () => {
      try {
        youtubePlayer.cueVideoById(video.videoId, 0);
      } catch (error) {
        addSystemMessage('O player do YouTube ainda está carregando. Tente clicar em Carregar de novo.');
      }
    };
    if (youtubeReady && youtubePlayer) start();
    else setTimeout(start, 700);
  }

  if (video.type === 'mp4') {
    if (youtubeReady && youtubePlayer) youtubePlayer.stopVideo();
    htmlVideo.src = video.url;
    htmlVideo.currentTime = 0;
  }
}

function getCurrentTime() {
  if (currentVideoType === 'youtube' && youtubeReady && youtubePlayer.getCurrentTime) {
    return youtubePlayer.getCurrentTime();
  }

  if (currentVideoType === 'mp4') {
    return htmlVideo.currentTime;
  }

  return 0;
}

function emitSync(action) {
  if (!currentVideoType || applyingRemoteSync) return;

  const now = Date.now();
  if (now - lastEmitAt < 500) return;
  lastEmitAt = now;

  socket.emit('sync-video', {
    action,
    time: getCurrentTime()
  });
}

function applySync(state) {
  if (!currentVideoType || !state) return;

  applyingRemoteSync = true;
  const time = Number(state.time) || 0;

  if (currentVideoType === 'youtube') {
    const run = () => {
      const current = youtubePlayer.getCurrentTime ? youtubePlayer.getCurrentTime() : 0;
      if (Math.abs(current - time) > 1 || state.action === 'seek') youtubePlayer.seekTo(time, true);
      if (state.action === 'play') youtubePlayer.playVideo();
      if (state.action === 'pause') youtubePlayer.pauseVideo();
    };

    if (youtubeReady && youtubePlayer) run();
    else setTimeout(run, 700);
  }

  if (currentVideoType === 'mp4') {
    if (Math.abs(htmlVideo.currentTime - time) > 1) {
      htmlVideo.currentTime = time;
    }

    if (state.action === 'seek') return;
    if (state.action === 'play') htmlVideo.play().catch(() => {
      addSystemMessage('Toque no player ou no botão Play para liberar o vídeo no celular.');
    });
    if (state.action === 'pause') htmlVideo.pause();
  }

  setTimeout(() => {
    applyingRemoteSync = false;
  }, 900);
}

function handleYoutubeState(event) {
  if (applyingRemoteSync || currentVideoType !== 'youtube') return;

  if (event.data === YT.PlayerState.PLAYING) emitSync('play');
  if (event.data === YT.PlayerState.PAUSED) emitSync('pause');
}

randomRoomBtn.addEventListener('click', () => {
  roomInput.value = generateRoomCode();
});

joinForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const name = nameInput.value.trim();
  const roomId = roomInput.value.trim().toUpperCase();
  if (!name || !roomId) return;

  currentUserName = name;
  currentRoom = roomId;
  socket.emit('join-room', { name, roomId });
});

copyRoomBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(currentRoom);
    addSystemMessage('Código da sala copiado.');
  } catch (error) {
    addSystemMessage(`Código da sala: ${currentRoom}`);
  }
});

videoForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const parsed = parseVideoUrl(videoUrlInput.value);
  if (!parsed) {
    addSystemMessage('Use um link do YouTube ou um link direto terminado em .mp4');
    return;
  }

  socket.emit('set-video', parsed);
  videoUrlInput.value = '';
});

htmlVideo.addEventListener('play', () => {
  if (!applyingRemoteSync) emitSync('play');
});

htmlVideo.addEventListener('pause', () => {
  if (!applyingRemoteSync) emitSync('pause');
});

// O evento "seeked" continua sem sincronização automática para evitar loop entre dois aparelhos.


playBtn.addEventListener('click', () => {
  if (!currentVideoType) {
    addSystemMessage('Carregue um vídeo primeiro.');
    return;
  }

  if (currentVideoType === 'youtube' && youtubeReady && youtubePlayer) {
    youtubePlayer.playVideo();
    emitSync('play');
  }

  if (currentVideoType === 'mp4') {
    htmlVideo.play().catch(() => addSystemMessage('Toque no player para liberar o vídeo.'));
    emitSync('play');
  }
});

pauseBtn.addEventListener('click', () => {
  if (!currentVideoType) return;

  if (currentVideoType === 'youtube' && youtubeReady && youtubePlayer) {
    youtubePlayer.pauseVideo();
    emitSync('pause');
  }

  if (currentVideoType === 'mp4') {
    htmlVideo.pause();
    emitSync('pause');
  }
});

syncBtn.addEventListener('click', () => {
  if (!currentVideoType) {
    addSystemMessage('Carregue um vídeo primeiro.');
    return;
  }

  emitSync('seek');
  addSystemMessage('Sincronização enviada para a sala.');
});

chatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  socket.emit('chat-message', text);
  chatInput.value = '';
});

socket.on('joined', (data) => {
  currentRoom = data.roomId;
  roomLabel.textContent = `Metflix • Sala ${data.roomId}`;
  statusLabel.textContent = data.youAreHost ? 'Você criou a sala' : 'Você entrou na sala';
  showRoom();

  addSystemMessage('Sala conectada. Envie o mesmo código para a outra pessoa.');

  if (data.video) {
    loadVideo(data.video);
    setTimeout(() => applySync(data.lastState), 900);
  }
});

socket.on('users-update', () => {
  // A lista de pessoas na sala foi removida da tela para abrir espaço para o chat.
});

socket.on('video-update', (video) => {
  loadVideo(video);
  addSystemMessage('Vídeo carregado na sala.');
});

socket.on('sync-video', applySync);
socket.on('chat-message', addChatMessage);
socket.on('system-message', addSystemMessage);
