// The ONE data interface the whole UI imports. Production builds get the cloud store, `npm run dev` gets the local one.
import * as localStore from './localStore.js';
import * as cloudStore from './cloudStore.js';

// Vite's own PROD flag decides, never an env var (guarded so plain Node can import this too).
const store = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.PROD) ? cloudStore : localStore;

export const api = {
  // auth
  ensureSeeded: store.ensureSeeded,
  nameExists: store.nameExists,
  login: store.login,
  getSession: store.getSession,
  logout: store.logout,

  // players
  listPlayers: store.listPlayers,
  getPlayer: store.getPlayer,
  completeSetup: store.completeSetup,
  saveAvatar: store.saveAvatar,

  // shops
  getShop: store.getShop,
  listShops: store.listShops,
  saveShop: store.saveShop,

  // inventory
  getInventory: store.getInventory,
  addInventoryItem: store.addInventoryItem,
  removeInventoryItem: store.removeInventoryItem,

  // custom pixel creations
  getCreations: store.getCreations,
  addCreation: store.addCreation,

  // messages (sticky notes)
  sendMessage: store.sendMessage,
  listInbox: store.listInbox,
  markInboxRead: store.markInboxRead,
  listThreads: store.listThreads,
  markThreadRead: store.markThreadRead,
  deleteMessage: store.deleteMessage,

  // trades + gifts
  proposeTrade: store.proposeTrade,
  listTrades: store.listTrades,
  respondTrade: store.respondTrade,
  retractTrade: store.retractTrade,
  giftItem: store.giftItem,

  // announcements (admin broadcast → News tab)
  listAnnouncements: store.listAnnouncements,
  postAnnouncement: store.postAnnouncement,
  markNewsRead: store.markNewsRead,

  // notifications
  getCounts: store.getCounts,

  // reasons to come back: parcels, tasters, album, visitor book, street project
  getToday: store.getToday,
  openParcel: store.openParcel,
  takeSample: store.takeSample,
  getAlbum: store.getAlbum,
  visitShop: store.visitShop,
  listVisits: store.listVisits,
  markVisitsRead: store.markVisitsRead,
  listHappenings: store.listHappenings,
  getStreet: store.getStreet,
  giveToStreet: store.giveToStreet,

  // dev only (local store)
  devSwitch: store.devSwitch,
  resetStore: store.resetStore,
};

export default api;
