const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    isElectron: true,
    openMinecraftFolder: () => ipcRenderer.invoke('open-minecraft-folder'),
    exportToMinecraft: (filename) => ipcRenderer.invoke('export-to-minecraft', filename),
    showItemInFolder: (filePath) => ipcRenderer.invoke('show-item-in-folder', filePath),
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),
});
