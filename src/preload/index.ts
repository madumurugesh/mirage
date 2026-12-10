import { contextBridge, ipcRenderer, webUtils } from 'electron';
import { IPC_CHANNELS, type MirageApi } from '../shared/ipc';

const api: MirageApi = {
  getSnapshot: () => ipcRenderer.invoke(IPC_CHANNELS.GET_SNAPSHOT),
  createProduct: (input) => ipcRenderer.invoke(IPC_CHANNELS.CREATE_PRODUCT, input),
  updateProduct: (input) => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_PRODUCT, input),
  adjustQty: (id, delta) => ipcRenderer.invoke(IPC_CHANNELS.ADJUST_QTY, { id, delta }),
  batchAdjustQty: (ids, delta) => ipcRenderer.invoke(IPC_CHANNELS.BATCH_ADJUST_QTY, { ids, delta }),
  setQty: (id, qty) => ipcRenderer.invoke(IPC_CHANNELS.SET_QTY, { id, qty }),
  deleteProducts: (ids) => ipcRenderer.invoke(IPC_CHANNELS.DELETE_PRODUCTS, ids),
  restoreProducts: (records) => ipcRenderer.invoke(IPC_CHANNELS.RESTORE_PRODUCTS, records),
  updateSettings: (settings) => ipcRenderer.invoke(IPC_CHANNELS.UPDATE_SETTINGS, settings),
  previewImport: (filePath) => ipcRenderer.invoke(IPC_CHANNELS.PREVIEW_IMPORT, filePath),
  commitImport: (options) => ipcRenderer.invoke(IPC_CHANNELS.COMMIT_IMPORT, options),
  exportErrorCsv: (errors, sourceFileName) =>
    ipcRenderer.invoke(IPC_CHANNELS.EXPORT_ERROR_CSV, { errors, sourceFileName }),
  exportInventory: (req) => ipcRenderer.invoke(IPC_CHANNELS.EXPORT_INVENTORY, req),
  exportBackup: () => ipcRenderer.invoke(IPC_CHANNELS.EXPORT_BACKUP),
  restoreBackup: () => ipcRenderer.invoke(IPC_CHANNELS.RESTORE_BACKUP),
  openDataFolder: () => ipcRenderer.invoke(IPC_CHANNELS.OPEN_DATA_FOLDER),
  getPathForFile: (file) => webUtils.getPathForFile(file)
};

contextBridge.exposeInMainWorld('mirage', api);
