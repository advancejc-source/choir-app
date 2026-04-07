// audio-engine.js — core audio functions (extracted from satb_layer_game)

let audioContext = null;
let currentSource = null;
let mediaRecorder = null;
let recordTimeoutId = null;
let _activeSources = [];

export async function initAudioContext() {
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) throw new Error('Web Audio API not supported');

  if (audioContext && audioContext.state !== 'closed') {
    if (audioContext.state === 'suspended') await audioContext.resume();
    return audioContext;
  }

  audioContext = new AudioContextCtor();
  if (audioContext.state === 'suspended') await audioContext.resume();
  return audioContext;
}

// Decode a File or Blob into an AudioBuffer
export async function decodeAudioBlob(blob) {
  const ac = await initAudioContext();
  const arrayBuffer = await blob.arrayBuffer();
  return ac.decodeAudioData(arrayBuffer);
}

// Play a Blob/File. Returns a promise that resolves when playback ends.
export async function playBlob(blob) {
  stopPlayback();
  const ac = await initAudioContext();
  const buffer = await decodeAudioBlob(blob);

  currentSource = ac.createBufferSource();
  currentSource.buffer = buffer;
  currentSource.connect(ac.destination);

  return new Promise((resolve) => {
    currentSource.onended = () => {
      currentSource = null;
      resolve();
    };
    currentSource.start(ac.currentTime);
  });
}

export function stopPlayback() {
  // Stop all sources from multi-play
  if (_activeSources.length > 0) {
    _activeSources.forEach((src) => {
      try { src.stop(); } catch (_) { /* ignore */ }
      try { src.disconnect(); } catch (_) { /* ignore */ }
    });
    _activeSources = [];
  }
  if (currentSource) {
    try { currentSource.stop(); } catch (_) { /* ignore */ }
    try { currentSource.disconnect(); } catch (_) { /* ignore */ }
    currentSource = null;
  }
}

// Record from microphone. Returns a promise that resolves to { blob, mimeType }.
// Calls onCountdown(n) during 3-2-1 countdown.
// Max recording: 5 minutes.
export function startRecording({ onCountdown, onRecordingStart } = {}) {
  stopRecording();
  stopPlayback();

  return new Promise(async (resolve, reject) => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('getUserMedia not supported');
      }

      await initAudioContext();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];

      mediaRecorder = new MediaRecorder(stream);

      mediaRecorder.ondataavailable = (e) => {
        if (e.data?.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        if (recordTimeoutId !== null) {
          clearTimeout(recordTimeoutId);
          recordTimeoutId = null;
        }
        const mimeType = mediaRecorder.mimeType;
        const blob = new Blob(chunks, { type: mimeType });
        stream.getTracks().forEach((t) => t.stop());
        mediaRecorder = null;
        resolve({ blob, mimeType });
      };

      // 3-second countdown
      if (onCountdown) onCountdown(3);
      setTimeout(() => onCountdown?.(2), 1000);
      setTimeout(() => onCountdown?.(1), 2000);
      setTimeout(() => {
        if (!mediaRecorder) return;
        onRecordingStart?.();
        mediaRecorder.start();

        // Auto-stop after 5 minutes
        recordTimeoutId = setTimeout(() => {
          if (mediaRecorder?.state === 'recording') mediaRecorder.stop();
        }, 300000);
      }, 3000);
    } catch (err) {
      reject(err);
    }
  });
}

export function stopRecording() {
  if (recordTimeoutId !== null) {
    clearTimeout(recordTimeoutId);
    recordTimeoutId = null;
  }
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
  }
}

export function isRecording() {
  return mediaRecorder?.state === 'recording';
}

export function isPlaying() {
  return currentSource !== null;
}

// Play multiple blobs simultaneously, synchronized to the same startTime.
// Optional offsetsMs array: per-blob offset in milliseconds (positive = delay, negative = early).
// Returns a promise that resolves when ALL sources finish.
export async function playMultipleBlobs(blobs, offsetsMs = []) {
  stopPlayback();
  if (blobs.length === 0) return;

  const ac = await initAudioContext();
  const buffers = await Promise.all(blobs.map((b) => decodeAudioBlob(b)));

  const sources = [];
  const baseTime = ac.currentTime;

  buffers.forEach((buffer, i) => {
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.connect(ac.destination);
    sources.push(src);
  });

  // Track the first source as currentSource so isPlaying() works
  currentSource = sources[0];

  return new Promise((resolve) => {
    let finished = 0;
    sources.forEach((src, i) => {
      src.onended = () => {
        finished++;
        if (finished >= sources.length) {
          currentSource = null;
          resolve();
        }
      };
      const offsetSec = (offsetsMs[i] || 0) / 1000;
      const when = Math.max(baseTime + offsetSec, baseTime);
      const clipStart = offsetSec < 0 ? -offsetSec : 0;
      src.start(when, clipStart);
    });

    // Store all sources so stopPlayback can stop them all
    _activeSources = sources;
  });
}

export function stopAll() {
  stopRecording();
  stopPlayback();
}
