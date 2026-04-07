// ui.js — page rendering and event binding

import { addSong, getAllSongs, deleteSong, getSongById, addSection, deleteSection, ensureSectionTracks, getTrackById, updateTrackAudio, getTracksBySection, addCustomTrack, deleteTrack, PARTS } from './db.js?v=3';
import { navigate } from './router.js?v=3';
import * as audio from './audio-engine.js?v=3';

// ── Home Page ──

export function showHome() {
  document.getElementById('page-home').classList.add('page--active');
}

export function initHome() {
  document.getElementById('btn-conductor').addEventListener('click', () => {
    navigate('#/conductor/songs');
  });

  document.getElementById('btn-member').addEventListener('click', () => {
    navigate('#/member/songs');
  });
}

// ── Conductor: Song List ──

export async function showConductorSongs() {
  document.getElementById('page-conductor-songs').classList.add('page--active');
  await renderSongList();
}

async function renderSongList() {
  const songs = await getAllSongs();
  const list = document.getElementById('song-list');

  if (songs.length === 0) {
    list.innerHTML = '<p class="empty-hint">還沒有歌曲，點上方按鈕新增</p>';
    return;
  }

  list.innerHTML = songs
    .map(
      (song) => `
    <div class="song-card" data-id="${song.id}">
      <span class="song-name">${escapeHtml(song.name)}</span>
      <button class="btn-delete" data-id="${song.id}" aria-label="刪除">✕</button>
    </div>
  `
    )
    .join('');

  // Bind song card click → navigate to detail
  list.querySelectorAll('.song-card').forEach((card) => {
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      navigate(`#/conductor/song/${card.dataset.id}`);
    });
  });

  // Bind delete buttons
  list.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const name = btn.closest('.song-card').querySelector('.song-name').textContent;
      if (confirm(`確定要刪除「${name}」嗎？`)) {
        await deleteSong(id);
        await renderSongList();
      }
    });
  });
}

export function initConductorSongs() {
  // Back button
  document.getElementById('btn-back-home').addEventListener('click', () => {
    navigate('#/');
  });

  // Add song
  document.getElementById('btn-add-song').addEventListener('click', async () => {
    showAddSongModal();
  });
}

// ── Add Song Modal ──

function showAddSongModal() {
  const modal = document.getElementById('modal-add-song');
  const input = document.getElementById('input-song-name');
  modal.classList.add('modal--active');
  input.value = '';
  input.focus();
}

function hideAddSongModal() {
  document.getElementById('modal-add-song').classList.remove('modal--active');
}

export function initAddSongModal() {
  const input = document.getElementById('input-song-name');

  document.getElementById('btn-modal-cancel').addEventListener('click', hideAddSongModal);

  document.getElementById('btn-modal-confirm').addEventListener('click', async () => {
    await confirmAddSong();
  });

  input.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      await confirmAddSong();
    }
  });

  // Close modal on backdrop click
  document.getElementById('modal-add-song').addEventListener('click', (e) => {
    if (e.target.id === 'modal-add-song') {
      hideAddSongModal();
    }
  });
}

async function confirmAddSong() {
  const input = document.getElementById('input-song-name');
  const name = input.value.trim();
  if (!name) return;

  await addSong(name);
  hideAddSongModal();
  await renderSongList();
}

// ── Conductor: Song Detail ──

let currentSongId = null;

export async function showConductorSongDetail(params) {
  currentSongId = params.id;
  const song = await getSongById(currentSongId);

  if (!song) {
    navigate('#/conductor/songs');
    return;
  }

  document.getElementById('detail-song-name').textContent = song.name;
  document.getElementById('page-conductor-song-detail').classList.add('page--active');
  await renderSectionList();
}

async function renderSectionList() {
  const song = await getSongById(currentSongId);
  const list = document.getElementById('section-list');

  if (!song || song.sections.length === 0) {
    list.innerHTML = '<p class="empty-hint">還沒有段落，點上方按鈕新增</p>';
    return;
  }

  list.innerHTML = song.sections
    .map(
      (sec) => `
    <div class="section-card" data-id="${sec.id}">
      <span class="section-name">${escapeHtml(sec.name)}</span>
      <button class="btn-delete" data-id="${sec.id}" aria-label="刪除">✕</button>
    </div>
  `
    )
    .join('');

  // Bind section card click → navigate to workbench
  list.querySelectorAll('.section-card').forEach((card) => {
    card.addEventListener('click', () => {
      navigate(`#/conductor/song/${currentSongId}/section/${card.dataset.id}`);
    });
  });

  // Bind delete buttons
  list.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const sectionId = btn.dataset.id;
      const name = btn.closest('.section-card').querySelector('.section-name').textContent;
      if (confirm(`確定要刪除段落「${name}」嗎？`)) {
        await deleteSection(currentSongId, sectionId);
        await renderSectionList();
      }
    });
  });
}

export function initConductorSongDetail() {
  document.getElementById('btn-back-songs').addEventListener('click', () => {
    navigate('#/conductor/songs');
  });

  document.getElementById('btn-add-section').addEventListener('click', () => {
    showAddSectionModal();
  });
}

// ── Add Section Modal ──

function showAddSectionModal() {
  const modal = document.getElementById('modal-add-section');
  const input = document.getElementById('input-section-name');
  modal.classList.add('modal--active');
  input.value = '';
  input.focus();
}

function hideAddSectionModal() {
  document.getElementById('modal-add-section').classList.remove('modal--active');
}

export function initAddSectionModal() {
  const input = document.getElementById('input-section-name');

  document.getElementById('btn-section-cancel').addEventListener('click', hideAddSectionModal);

  document.getElementById('btn-section-confirm').addEventListener('click', async () => {
    await confirmAddSection();
  });

  input.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      await confirmAddSection();
    }
  });

  document.getElementById('modal-add-section').addEventListener('click', (e) => {
    if (e.target.id === 'modal-add-section') {
      hideAddSectionModal();
    }
  });
}

async function confirmAddSection() {
  const input = document.getElementById('input-section-name');
  const name = input.value.trim();
  if (!name) return;

  await addSection(currentSongId, name);
  hideAddSectionModal();
  await renderSectionList();
}

// ── Conductor: Section Workbench ──

let currentWorkbenchSongId = null;
let currentWorkbenchSectionId = null;

export async function showSectionWorkbench(params) {
  currentWorkbenchSongId = params.songId;
  currentWorkbenchSectionId = params.sectionId;

  const song = await getSongById(currentWorkbenchSongId);
  if (!song) {
    navigate('#/conductor/songs');
    return;
  }

  const section = song.sections.find((s) => s.id === currentWorkbenchSectionId);
  if (!section) {
    navigate(`#/conductor/song/${currentWorkbenchSongId}`);
    return;
  }

  document.getElementById('wb-song-name').textContent = song.name;
  document.getElementById('wb-section-name').textContent = section.name;
  document.getElementById('page-conductor-section-workbench').classList.add('page--active');

  const tracks = await ensureSectionTracks(currentWorkbenchSongId, currentWorkbenchSectionId);
  renderTrackList(tracks);
}

function renderTrackList(tracks) {
  const list = document.getElementById('track-list');
  const partMap = Object.fromEntries(PARTS.map((p) => [p.key, p]));

  const sorted = [...tracks].sort(
    (a, b) => PARTS.findIndex((p) => p.key === a.part) - PARTS.findIndex((p) => p.key === b.part)
  );

  list.innerHTML = sorted
    .map((track) => {
      const part = partMap[track.part];
      const label = part ? part.label : (track.label || track.part);
      const icon = part ? part.icon : (track.icon || '🎵');
      const statusLabel = track.status === 'ready' ? '已完成' : '無音檔';
      const statusClass = track.status === 'ready' ? 'track-status--ready' : 'track-status--empty';
      const isCustom = !part;
      return `
    <div class="track-card" data-id="${track.id}" data-part="${track.part}">
      <div class="track-info">
        <span class="track-icon">${icon}</span>
        <span class="track-label">${label}</span>
        <span class="track-status ${statusClass}">${statusLabel}</span>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        ${isCustom ? `<button class="btn-delete btn-delete-track" data-id="${track.id}" aria-label="刪除">✕</button>` : ''}
        <button class="btn-manage">管理</button>
      </div>
    </div>
  `;
    })
    .join('');

  list.innerHTML += `
    <button id="btn-add-custom-track" class="btn-add" style="margin-top:8px;">＋ 新增聲部</button>
  `;

  list.querySelectorAll('.btn-manage').forEach((btn) => {
    const card = btn.closest('.track-card');
    btn.addEventListener('click', () => {
      navigate(`#/conductor/song/${currentWorkbenchSongId}/section/${currentWorkbenchSectionId}/track/${card.dataset.id}`);
    });
  });

  list.querySelectorAll('.btn-delete-track').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (confirm('確定要刪除這個聲部嗎？')) {
        await deleteTrack(btn.dataset.id);
        const tracks = await getTracksBySection(currentWorkbenchSongId, currentWorkbenchSectionId);
        renderTrackList(tracks);
      }
    });
  });

  document.getElementById('btn-add-custom-track').addEventListener('click', () => {
    showAddCustomTrackModal();
  });
}

export function initSectionWorkbench() {
  document.getElementById('btn-back-detail').addEventListener('click', () => {
    navigate(`#/conductor/song/${currentWorkbenchSongId}`);
  });

  document.getElementById('btn-custom-track-cancel').addEventListener('click', hideAddCustomTrackModal);
  document.getElementById('btn-custom-track-confirm').addEventListener('click', async () => {
    await confirmAddCustomTrack();
  });
  document.getElementById('input-custom-track-name').addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') await confirmAddCustomTrack();
  });
  document.getElementById('modal-add-custom-track').addEventListener('click', (e) => {
    if (e.target.id === 'modal-add-custom-track') hideAddCustomTrackModal();
  });
}

function showAddCustomTrackModal() {
  const modal = document.getElementById('modal-add-custom-track');
  const input = document.getElementById('input-custom-track-name');
  modal.classList.add('modal--active');
  input.value = '';
  input.focus();
}

function hideAddCustomTrackModal() {
  document.getElementById('modal-add-custom-track').classList.remove('modal--active');
}

async function confirmAddCustomTrack() {
  const input = document.getElementById('input-custom-track-name');
  const name = input.value.trim();
  if (!name) return;
  await addCustomTrack(currentWorkbenchSongId, currentWorkbenchSectionId, name);
  hideAddCustomTrackModal();
  const tracks = await getTracksBySection(currentWorkbenchSongId, currentWorkbenchSectionId);
  renderTrackList(tracks);
}

// ── Conductor: Track Manage ──

let currentTrackId = null;
let currentTrackSongId = null;
let currentTrackSectionId = null;

export async function showTrackManage(params) {
  currentTrackSongId = params.songId;
  currentTrackSectionId = params.sectionId;
  currentTrackId = params.trackId;

  const song = await getSongById(currentTrackSongId);
  if (!song) { navigate('#/conductor/songs'); return; }

  const section = song.sections.find((s) => s.id === currentTrackSectionId);
  if (!section) { navigate(`#/conductor/song/${currentTrackSongId}`); return; }

  const track = await getTrackById(currentTrackId);
  if (!track) { navigate(`#/conductor/song/${currentTrackSongId}/section/${currentTrackSectionId}`); return; }

  const partInfo = PARTS.find((p) => p.key === track.part) || {
    icon: track.icon || '🎵',
    label: track.label || track.part,
  };

  document.getElementById('tm-song-name').textContent = song.name;
  document.getElementById('tm-section-name').textContent = section.name;
  document.getElementById('tm-part-icon').textContent = partInfo.icon;
  document.getElementById('tm-part-label').textContent = partInfo.label;
  updateTrackManageStatus(track);
  document.getElementById('tm-status-text').textContent = '';

  // Reset button states
  const recordBtn = document.getElementById('btn-tm-record');
  recordBtn.textContent = '';
  recordBtn.innerHTML = '<span class="btn-action-icon">&#x23FA;</span><span>現場錄音</span>';
  recordBtn.classList.remove('recording');

  const playBtn = document.getElementById('btn-tm-play');
  playBtn.innerHTML = '<span class="btn-action-icon">&#x25B6;</span><span>播放試聽</span>';
  playBtn.classList.remove('playing');

  document.getElementById('page-conductor-track-manage').classList.add('page--active');
}

function updateTrackManageStatus(track) {
  const statusEl = document.getElementById('tm-part-status');
  const playBtn = document.getElementById('btn-tm-play');

  if (track.status === 'ready') {
    statusEl.textContent = '已完成';
    statusEl.className = 'track-status track-status--ready';
    playBtn.disabled = false;
  } else {
    statusEl.textContent = '未建立';
    statusEl.className = 'track-status track-status--empty';
    playBtn.disabled = true;
  }
}

export function initTrackManage() {
  // Back button
  document.getElementById('btn-back-workbench').addEventListener('click', () => {
    audio.stopAll();
    navigate(`#/conductor/song/${currentTrackSongId}/section/${currentTrackSectionId}`);
  });

  // Upload
  document.getElementById('btn-tm-upload').addEventListener('click', () => {
    audio.stopAll();
    document.getElementById('tm-file-input').click();
  });

  document.getElementById('tm-file-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const statusText = document.getElementById('tm-status-text');
    statusText.textContent = '上傳中...';

    try {
      // Verify the file is decodable
      await audio.decodeAudioBlob(file);

      const track = await updateTrackAudio(currentTrackId, {
        blob: file,
        mimeType: file.type,
        status: 'ready',
      });
      updateTrackManageStatus(track);
      statusText.textContent = '上傳成功';
    } catch (err) {
      statusText.textContent = '上傳失敗：' + err.message;
    }

    // Reset file input so same file can be re-selected
    e.target.value = '';
  });

  // Record
  document.getElementById('btn-tm-record').addEventListener('click', async () => {
    const recordBtn = document.getElementById('btn-tm-record');
    const statusText = document.getElementById('tm-status-text');

    // If already recording, stop
    if (audio.isRecording()) {
      audio.stopRecording();
      return;
    }

    audio.stopAll();

    try {
      const result = await audio.startRecording({
        onCountdown: (n) => {
          statusText.textContent = `準備中... ${n}`;
        },
        onRecordingStart: () => {
          statusText.textContent = '錄音中... 點擊停止';
          recordBtn.innerHTML = '<span class="btn-action-icon">&#x23F9;</span><span>停止錄音</span>';
          recordBtn.classList.add('recording');
        },
      });

      recordBtn.innerHTML = '<span class="btn-action-icon">&#x23FA;</span><span>現場錄音</span>';
      recordBtn.classList.remove('recording');

      statusText.textContent = '儲存中...';
      const track = await updateTrackAudio(currentTrackId, {
        blob: result.blob,
        mimeType: result.mimeType,
        status: 'ready',
      });
      updateTrackManageStatus(track);
      statusText.textContent = '錄音完成';
    } catch (err) {
      recordBtn.innerHTML = '<span class="btn-action-icon">&#x23FA;</span><span>現場錄音</span>';
      recordBtn.classList.remove('recording');
      statusText.textContent = '錄音失敗：' + err.message;
    }
  });

  // Play
  document.getElementById('btn-tm-play').addEventListener('click', async () => {
    const playBtn = document.getElementById('btn-tm-play');
    const statusText = document.getElementById('tm-status-text');

    // If already playing, stop
    if (audio.isPlaying()) {
      audio.stopPlayback();
      playBtn.innerHTML = '<span class="btn-action-icon">&#x25B6;</span><span>播放試聽</span>';
      playBtn.classList.remove('playing');
      statusText.textContent = '';
      return;
    }

    const track = await getTrackById(currentTrackId);
    if (!track?.blob) {
      statusText.textContent = '沒有音檔可播放';
      return;
    }

    try {
      playBtn.innerHTML = '<span class="btn-action-icon">&#x23F9;</span><span>停止播放</span>';
      playBtn.classList.add('playing');
      statusText.textContent = '播放中...';

      await audio.playBlob(track.blob);

      playBtn.innerHTML = '<span class="btn-action-icon">&#x25B6;</span><span>播放試聽</span>';
      playBtn.classList.remove('playing');
      statusText.textContent = '';
    } catch (err) {
      playBtn.innerHTML = '<span class="btn-action-icon">&#x25B6;</span><span>播放試聽</span>';
      playBtn.classList.remove('playing');
      statusText.textContent = '播放失敗：' + err.message;
    }
  });
}

// ── Member: Song List ──

export async function showMemberSongs() {
  document.getElementById('page-member-songs').classList.add('page--active');
  await renderMemberSongList();
}

async function renderMemberSongList() {
  const songs = await getAllSongs();
  const list = document.getElementById('member-song-list');

  if (songs.length === 0) {
    list.innerHTML = '<p class="empty-hint">指揮還沒建立歌曲</p>';
    return;
  }

  list.innerHTML = songs
    .map(
      (song) => `
    <div class="song-card" data-id="${song.id}">
      <span class="song-name">${escapeHtml(song.name)}</span>
    </div>
  `
    )
    .join('');

  list.querySelectorAll('.song-card').forEach((card) => {
    card.addEventListener('click', () => {
      navigate(`#/member/song/${card.dataset.id}`);
    });
  });
}

export function initMemberSongs() {
  document.getElementById('btn-member-back-home').addEventListener('click', () => {
    navigate('#/');
  });
}

// ── Member: Song Detail (sections) ──

let memberSongId = null;

export async function showMemberSongDetail(params) {
  memberSongId = params.id;
  const song = await getSongById(memberSongId);
  if (!song) { navigate('#/member/songs'); return; }

  document.getElementById('member-detail-song-name').textContent = song.name;
  document.getElementById('page-member-song-detail').classList.add('page--active');

  const list = document.getElementById('member-section-list');

  if (song.sections.length === 0) {
    list.innerHTML = '<p class="empty-hint">這首歌還沒有段落</p>';
    return;
  }

  list.innerHTML = song.sections
    .map(
      (sec) => `
    <div class="section-card" data-id="${sec.id}">
      <span class="section-name">${escapeHtml(sec.name)}</span>
    </div>
  `
    )
    .join('');

  list.querySelectorAll('.section-card').forEach((card) => {
    card.addEventListener('click', () => {
      navigate(`#/member/song/${memberSongId}/section/${card.dataset.id}`);
    });
  });
}

export function initMemberSongDetail() {
  document.getElementById('btn-member-back-songs').addEventListener('click', () => {
    navigate('#/member/songs');
  });
}

// ── Member: Practice ──

let practiceSongId = null;
let practiceSectionId = null;
let memberRecordingBlob = null;

export async function showMemberPractice(params) {
  practiceSongId = params.songId;
  practiceSectionId = params.sectionId;

  const song = await getSongById(practiceSongId);
  if (!song) { navigate('#/member/songs'); return; }

  const section = song.sections.find((s) => s.id === practiceSectionId);
  if (!section) { navigate(`#/member/song/${practiceSongId}`); return; }

  document.getElementById('mp-song-name').textContent = song.name;
  document.getElementById('mp-section-name').textContent = section.name;
  document.getElementById('mp-status-text').textContent = '';
  document.getElementById('btn-mp-stop').disabled = true;
  memberRecordingBlob = null;
  updateMemberRecordingUI();
  resetMemberRecordBtn();
  document.getElementById('mr-offset-slider').value = '0';
  document.getElementById('mr-offset-value').textContent = '0ms';
  document.getElementById('page-member-practice').classList.add('page--active');

  // Show onboarding overlay on first visit
  const overlay = document.getElementById('onboarding-overlay');
  if (!localStorage.getItem('seen_onboarding')) {
    overlay.hidden = false;
  } else {
    overlay.hidden = true;
  }

  const tracks = await getTracksBySection(practiceSongId, practiceSectionId);
  renderPracticeChecks(tracks);
}

function renderPracticeChecks(tracks) {
  const container = document.getElementById('mp-track-checks');
  const partMap = Object.fromEntries(PARTS.map((p) => [p.key, p]));
  const sorted = [...tracks].sort(
    (a, b) => PARTS.findIndex((p) => p.key === a.part) - PARTS.findIndex((p) => p.key === b.part)
  );

  container.innerHTML = sorted
    .map((track) => {
      const part = partMap[track.part];
      const partIcon = part ? part.icon : (track.icon || '🎵');
      const partLabel = part ? part.label : (track.label || track.part);
      const ready = track.status === 'ready';
      const disabledClass = ready ? '' : ' disabled';
      const checkedAttr = ready ? ' checked' : '';
      const disabledAttr = ready ? '' : ' disabled';
      return `
    <label class="mp-check-card${disabledClass}">
      <input type="checkbox" data-track-id="${track.id}"${checkedAttr}${disabledAttr}>
      <span class="mp-check-icon">${partIcon}</span>
      <span class="mp-check-label">${partLabel}</span>
      <span class="mp-check-status track-status ${ready ? 'track-status--ready' : 'track-status--empty'}">${ready ? '已完成' : '無音檔'}</span>
    </label>
  `;
    })
    .join('');

  updatePlayButtonState();

  // Update play button when checkboxes change
  container.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
    cb.addEventListener('change', updatePlayButtonState);
  });
}

function updatePlayButtonState() {
  const checked = document.querySelectorAll('#mp-track-checks input[type="checkbox"]:checked');
  const noneChecked = checked.length === 0;
  const playBtn = document.getElementById('btn-mp-play');
  playBtn.disabled = noneChecked;

  // Hint visibility
  const hint = document.getElementById('mp-hint');
  hint.classList.toggle('mp-hint--hidden', !noneChecked);

  // Nudge play button once when first track is checked
  if (!noneChecked) {
    playBtn.classList.remove('btn-action--nudge');
    void playBtn.offsetWidth; // reflow to restart animation
    playBtn.classList.add('btn-action--nudge');
  }

  updatePracticeStatus();
}

function updatePracticeStatus() {
  const statusText = document.getElementById('mp-status-text');
  // Don't overwrite active playback/recording messages
  if (audio.isPlaying() || audio.isRecording()) return;

  const checkedCount = document.querySelectorAll('#mp-track-checks input[type="checkbox"]:checked').length;
  const hasRec = memberRecordingBlob !== null;
  const offsetMs = parseInt(document.getElementById('mr-offset-slider').value, 10) || 0;

  const parts = [];
  parts.push(`已選 ${checkedCount} 軌`);
  if (hasRec) parts.push('已錄音');
  if (hasRec && offsetMs !== 0) parts.push(`偏移 ${offsetMs >= 0 ? '+' : ''}${offsetMs}ms`);
  statusText.textContent = parts.join('　');
}

export function initMemberPractice() {
  // Onboarding dismiss
  document.getElementById('btn-onboarding-dismiss').addEventListener('click', () => {
    localStorage.setItem('seen_onboarding', 'true');
    document.getElementById('onboarding-overlay').hidden = true;
  });

  document.getElementById('btn-member-back-detail').addEventListener('click', () => {
    audio.stopAll();
    navigate(`#/member/song/${practiceSongId}`);
  });

  document.getElementById('btn-mp-play').addEventListener('click', async () => {
    const statusText = document.getElementById('mp-status-text');
    const playBtn = document.getElementById('btn-mp-play');
    const stopBtn = document.getElementById('btn-mp-stop');

    // Collect checked track IDs
    const checkedIds = [];
    document.querySelectorAll('#mp-track-checks input[type="checkbox"]:checked').forEach((cb) => {
      checkedIds.push(cb.dataset.trackId);
    });

    if (checkedIds.length === 0) {
      statusText.textContent = '請先選擇至少一個聲部';
      return;
    }

    audio.stopAll();

    // Load blobs from DB
    const blobs = [];
    for (const id of checkedIds) {
      const track = await getTrackById(id);
      if (track?.blob) blobs.push(track.blob);
    }

    if (blobs.length === 0) {
      statusText.textContent = '勾選的聲部沒有音檔，請換一個聲部';
      return;
    }

    try {
      playBtn.disabled = true;
      stopBtn.disabled = false;
      statusText.textContent = `播放中（${blobs.length} 軌）...`;

      await audio.playMultipleBlobs(blobs);

      playBtn.disabled = false;
      stopBtn.disabled = true;
      updatePracticeStatus();
    } catch (err) {
      statusText.textContent = '播放失敗：' + err.message;
      playBtn.disabled = false;
      stopBtn.disabled = true;
    }
  });

  document.getElementById('btn-mp-stop').addEventListener('click', () => {
    audio.stopAll();
    document.getElementById('btn-mp-play').disabled = false;
    document.getElementById('btn-mp-stop').disabled = true;
    updatePlayButtonState();
  });

  // ── Member Recording: offset slider ──
  document.getElementById('mr-offset-slider').addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10);
    document.getElementById('mr-offset-value').textContent = (v >= 0 ? '+' : '') + v + 'ms';
    updatePracticeStatus();
  });

  // ── Member Recording: record ──
  document.getElementById('btn-mr-record').addEventListener('click', async () => {
    const recordBtn = document.getElementById('btn-mr-record');
    const statusText = document.getElementById('mp-status-text');

    if (audio.isRecording()) {
      audio.stopRecording();
      return;
    }

    audio.stopAll();

    try {
      const result = await audio.startRecording({
        onCountdown: (n) => {
          statusText.textContent = `準備中... ${n}`;
        },
        onRecordingStart: () => {
          statusText.textContent = '錄音中... 點擊停止';
          recordBtn.innerHTML = '<span class="btn-action-icon">&#x23F9;</span><span>停止錄音</span>';
          recordBtn.classList.add('recording');
        },
      });

      resetMemberRecordBtn();
      memberRecordingBlob = result.blob;
      updateMemberRecordingUI();
      statusText.textContent = '✓ 已錄音，可以播放比對';
      const compareBtn = document.getElementById('btn-mr-compare');
      compareBtn.classList.remove('btn-action--nudge');
      void compareBtn.offsetWidth;
      compareBtn.classList.add('btn-action--nudge');
    } catch (err) {
      resetMemberRecordBtn();
      statusText.textContent = '錄音失敗：' + err.message;
    }
  });

  // ── Member Recording: compare play ──
  document.getElementById('btn-mr-compare').addEventListener('click', async () => {
    const statusText = document.getElementById('mp-status-text');
    const compareBtn = document.getElementById('btn-mr-compare');
    const stopBtn = document.getElementById('btn-mp-stop');

    if (!memberRecordingBlob) return;

    audio.stopAll();

    // Collect checked track blobs
    const blobs = [];
    const checkedIds = [];
    document.querySelectorAll('#mp-track-checks input[type="checkbox"]:checked').forEach((cb) => {
      checkedIds.push(cb.dataset.trackId);
    });
    for (const id of checkedIds) {
      const track = await getTrackById(id);
      if (track?.blob) blobs.push(track.blob);
    }

    // Build offsets: 0 for each track, slider value for member recording
    const offsets = blobs.map(() => 0);
    blobs.push(memberRecordingBlob);
    const offsetMs = parseInt(document.getElementById('mr-offset-slider').value, 10) || 0;
    offsets.push(offsetMs);

    try {
      compareBtn.disabled = true;
      stopBtn.disabled = false;
      statusText.textContent = `比對播放中（${blobs.length} 軌，偏移 ${offsetMs >= 0 ? '+' : ''}${offsetMs}ms）...`;

      await audio.playMultipleBlobs(blobs, offsets);

      compareBtn.disabled = false;
      stopBtn.disabled = true;
      updatePracticeStatus();
    } catch (err) {
      statusText.textContent = '播放失敗：' + err.message;
      compareBtn.disabled = false;
      stopBtn.disabled = true;
    }
  });

  // ── Member Recording: clear ──
  document.getElementById('btn-mr-clear').addEventListener('click', () => {
    audio.stopAll();
    memberRecordingBlob = null;
    updateMemberRecordingUI();
    updatePracticeStatus();
  });

  // ── Reset ──
  document.getElementById('btn-mp-reset').addEventListener('click', () => {
    audio.stopAll();
    memberRecordingBlob = null;

    // Uncheck all checkboxes
    document.querySelectorAll('#mp-track-checks input[type="checkbox"]').forEach((cb) => {
      if (!cb.disabled) cb.checked = false;
    });

    // Reset slider
    document.getElementById('mr-offset-slider').value = '0';
    document.getElementById('mr-offset-value').textContent = '0ms';

    // Reset all button states
    resetMemberRecordBtn();
    updateMemberRecordingUI();
    document.getElementById('btn-mp-play').disabled = true;
    document.getElementById('btn-mp-stop').disabled = true;
    updatePracticeStatus();
  });
}

function updateMemberRecordingUI() {
  const hasRecording = memberRecordingBlob !== null;
  document.getElementById('btn-mr-compare').disabled = !hasRecording;
  document.getElementById('btn-mr-clear').disabled = !hasRecording;
}

function resetMemberRecordBtn() {
  const btn = document.getElementById('btn-mr-record');
  btn.innerHTML = '<span class="btn-action-icon">&#x23FA;</span><span>錄下我的聲音</span>';
  btn.classList.remove('recording');
}

// ── Utility ──

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
