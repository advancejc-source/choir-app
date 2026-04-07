// db.js — IndexedDB wrapper for songs
// Database: choirApp, Store: songs

const DB_NAME = 'choirApp';
const DB_VERSION = 2;

const PARTS = [
  { key: 'piano',   label: '鋼琴伴奏', icon: '🎹' },
  { key: 'soprano', label: '女高音',   icon: '👩‍🎤' },
  { key: 'alto',    label: '女低音',   icon: '👩' },
  { key: 'tenor',   label: '男高音',   icon: '👨‍🎤' },
  { key: 'bass',    label: '男低音',   icon: '👨' },
];

export { PARTS };

let dbInstance = null;

function openDB() {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('songs')) {
        const store = db.createObjectStore('songs', { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains('tracks')) {
        const store = db.createObjectStore('tracks', { keyPath: 'id' });
        store.createIndex('section', ['songId', 'sectionId'], { unique: false });
      }
    };

    request.onsuccess = (e) => {
      dbInstance = e.target.result;
      // If the browser closes this connection (e.g. another tab upgrades), reset
      dbInstance.onversionchange = () => {
        dbInstance.close();
        dbInstance = null;
      };
      resolve(dbInstance);
    };

    request.onblocked = () => {
      // Close stale connection and retry
      if (dbInstance) {
        dbInstance.close();
        dbInstance = null;
      }
    };

    request.onerror = (e) => {
      reject(e.target.error);
    };
  });
}

export async function addSong(name) {
  const db = await openDB();
  const song = {
    id: crypto.randomUUID(),
    name: name.trim(),
    sections: [],
    createdAt: new Date().toISOString(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction('songs', 'readwrite');
    tx.objectStore('songs').add(song);
    tx.oncomplete = () => resolve(song);
    tx.onerror = (e) => reject(e.target.error);
  });
}

export async function getAllSongs() {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction('songs', 'readonly');
    const store = tx.objectStore('songs');
    const index = store.index('createdAt');
    const request = index.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function deleteSong(id) {
  const db = await openDB();
  // Also delete all tracks for this song
  const tracks = await getTracksBySong(id);

  return new Promise((resolve, reject) => {
    const tx = db.transaction(['songs', 'tracks'], 'readwrite');
    tx.objectStore('songs').delete(id);
    const trackStore = tx.objectStore('tracks');
    tracks.forEach((t) => trackStore.delete(t.id));
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

async function getTracksBySong(songId) {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readonly');
    const store = tx.objectStore('tracks');
    const results = [];
    const request = store.openCursor();
    request.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor) {
        if (cursor.value.songId === songId) results.push(cursor.value);
        cursor.continue();
      } else {
        resolve(results);
      }
    };
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function getSongById(id) {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction('songs', 'readonly');
    const request = tx.objectStore('songs').get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function addSection(songId, sectionName) {
  const db = await openDB();
  const song = await getSongById(songId);
  if (!song) throw new Error('Song not found');

  const section = {
    id: crypto.randomUUID(),
    name: sectionName.trim(),
  };
  song.sections.push(section);

  return new Promise((resolve, reject) => {
    const tx = db.transaction('songs', 'readwrite');
    tx.objectStore('songs').put(song);
    tx.oncomplete = () => resolve(section);
    tx.onerror = (e) => reject(e.target.error);
  });
}

export async function deleteSection(songId, sectionId) {
  const db = await openDB();
  const song = await getSongById(songId);
  if (!song) throw new Error('Song not found');

  song.sections = song.sections.filter((s) => s.id !== sectionId);
  // Also delete all tracks for this section
  const tracks = await getTracksBySection(songId, sectionId);

  return new Promise((resolve, reject) => {
    const tx = db.transaction(['songs', 'tracks'], 'readwrite');
    tx.objectStore('songs').put(song);
    const trackStore = tx.objectStore('tracks');
    tracks.forEach((t) => trackStore.delete(t.id));
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

// ── Tracks ──

export async function getTracksBySection(songId, sectionId) {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readonly');
    const index = tx.objectStore('tracks').index('section');
    const request = index.getAll([songId, sectionId]);
    request.onsuccess = () => resolve(request.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function ensureSectionTracks(songId, sectionId) {
  const existing = await getTracksBySection(songId, sectionId);
  if (existing.length > 0) return existing;

  const db = await openDB();
  const now = new Date().toISOString();
  const tracks = PARTS.map((p) => ({
    id: crypto.randomUUID(),
    songId,
    sectionId,
    part: p.key,
    status: 'empty',
    blob: null,
    mimeType: null,
    createdAt: now,
    updatedAt: now,
  }));

  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    const store = tx.objectStore('tracks');
    tracks.forEach((t) => store.add(t));
    tx.oncomplete = () => resolve(tracks);
    tx.onerror = (e) => reject(e.target.error);
  });
}

export async function getTrackById(id) {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readonly');
    const request = tx.objectStore('tracks').get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function updateTrackAudio(trackId, { blob, mimeType, status }) {
  const db = await openDB();
  const track = await getTrackById(trackId);
  if (!track) throw new Error('Track not found');

  track.blob = blob;
  track.mimeType = mimeType;
  track.status = status;
  track.updatedAt = new Date().toISOString();

  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    tx.objectStore('tracks').put(track);
    tx.oncomplete = () => resolve(track);
    tx.onerror = (e) => reject(e.target.error);
  });
}

export async function addCustomTrack(songId, sectionId, label) {
  const db = await openDB();
  const now = new Date().toISOString();
  const track = {
    id: crypto.randomUUID(),
    songId,
    sectionId,
    part: 'custom_' + crypto.randomUUID().slice(0, 8),
    label: label.trim(),
    icon: '🎵',
    status: 'empty',
    blob: null,
    mimeType: null,
    createdAt: now,
    updatedAt: now,
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    tx.objectStore('tracks').add(track);
    tx.oncomplete = () => resolve(track);
    tx.onerror = (e) => reject(e.target.error);
  });
}

export async function deleteTrack(trackId) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    tx.objectStore('tracks').delete(trackId);
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}
