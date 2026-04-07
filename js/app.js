// app.js — initialization

import { registerRoute, initRouter } from './router.js?v=3';
import {
  showHome,
  initHome,
  showConductorSongs,
  initConductorSongs,
  initAddSongModal,
  showConductorSongDetail,
  initConductorSongDetail,
  initAddSectionModal,
  showSectionWorkbench,
  initSectionWorkbench,
  showTrackManage,
  initTrackManage,
  showMemberSongs,
  initMemberSongs,
  showMemberSongDetail,
  initMemberSongDetail,
  showMemberPractice,
  initMemberPractice,
} from './ui.js?v=3';

// Register routes
registerRoute('#/', showHome);
registerRoute('#/conductor/songs', showConductorSongs);
registerRoute('#/conductor/song/:id', showConductorSongDetail);
registerRoute('#/conductor/song/:songId/section/:sectionId', showSectionWorkbench);
registerRoute('#/conductor/song/:songId/section/:sectionId/track/:trackId', showTrackManage);
registerRoute('#/member/songs', showMemberSongs);
registerRoute('#/member/song/:id', showMemberSongDetail);
registerRoute('#/member/song/:songId/section/:sectionId', showMemberPractice);

// Init UI event bindings (once)
initHome();
initConductorSongs();
initAddSongModal();
initConductorSongDetail();
initAddSectionModal();
initSectionWorkbench();
initTrackManage();
initMemberSongs();
initMemberSongDetail();
initMemberPractice();

// Start router
initRouter();
