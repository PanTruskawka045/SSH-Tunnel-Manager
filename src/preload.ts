import { contextBridge, ipcRenderer } from 'electron';
import { TunnelConfig, TunnelState, PrivateKey } from './common/types';

contextBridge.exposeInMainWorld('electron', {
  connect: (config: TunnelConfig) => ipcRenderer.invoke('tunnel:connect', config),
  disconnect: (id: string) => ipcRenderer.invoke('tunnel:disconnect', id),
  getTunnels: () => ipcRenderer.invoke('tunnel:get-all'),
  saveProfile: (config: TunnelConfig) => ipcRenderer.invoke('profile:save', config),
  deleteProfile: (id: string) => ipcRenderer.invoke('profile:delete', id),
  loadProfiles: () => ipcRenderer.invoke('profile:load-all'),
  onStatusChange: (callback: (tunnels: TunnelState[]) => void) => {
    const handler = (_: any, tunnels: TunnelState[]) => callback(tunnels);
    ipcRenderer.on('tunnel:status-change', handler);
    return () => ipcRenderer.removeListener('tunnel:status-change', handler);
  },
  removeStatusListener: () => {
      ipcRenderer.removeAllListeners('tunnel:status-change');
  },
  // Private Keys
  savePrivateKey: (key: PrivateKey) => ipcRenderer.invoke('privateKey:save', key),
  deletePrivateKey: (id: string) => ipcRenderer.invoke('privateKey:delete', id),
  loadPrivateKeys: () => ipcRenderer.invoke('privateKey:load-all'),
  selectPrivateKeyFile: () => ipcRenderer.invoke('privateKey:select-file'),
  // Hosts
  getHosts: () => ipcRenderer.invoke('hosts:get-all'),
  addHost: (ip: string, host: string) => ipcRenderer.invoke('hosts:add', ip, host),
  removeHost: (ip: string, host: string) => ipcRenderer.invoke('hosts:remove', ip, host),
  flushDns: () => ipcRenderer.invoke('hosts:flush-dns'),
  // Host Folders
  loadHostFolders: () => ipcRenderer.invoke('hostFolders:load'),
  saveHostFolders: (folders: any[]) => ipcRenderer.invoke('hostFolders:save', folders),
});
