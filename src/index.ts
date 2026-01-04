import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import Store from 'electron-store';
import * as path from 'path';
import { TunnelManager } from './lib/TunnelManager';
import { TunnelConfig, PrivateKey } from './common/types';

// Define the store schema or type
interface StoreSchema {
    profiles: TunnelConfig[];
    privateKeys: PrivateKey[];
}

const store = new Store<StoreSchema>({
    defaults: {
        profiles: [],
        privateKeys: []
    }
});

const tunnelManager = new TunnelManager();

declare const MAIN_WINDOW_WEBPACK_ENTRY: string;
declare const MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: string;

if (require('electron-squirrel-startup')) {
  app.quit();
}

let mainWindow: BrowserWindow | null = null;

const createWindow = (): void => {
  mainWindow = new BrowserWindow({
    height: 700,
    width: 1000,
    title: "SSH Tunnel Manager",
    icon: "icon.ico",
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
    },
  });

  mainWindow.loadURL(MAIN_WINDOW_WEBPACK_ENTRY);
  // mainWindow.webContents.openDevTools(); // Optional: keep devtools open for debug
};

app.on('ready', () => {
    createWindow();

    // IPC Handlers
    ipcMain.handle('tunnel:connect', async (_, config: TunnelConfig) => {
        await tunnelManager.connect(config);
    });

    ipcMain.handle('tunnel:disconnect', async (_, id: string) => {
        await tunnelManager.disconnect(id);
    });

    ipcMain.handle('tunnel:get-all', async () => {
        return tunnelManager.getStates();
    });

    ipcMain.handle('profile:save', async (_, config: TunnelConfig) => {
        const profiles = ((store as any).get('profiles') as TunnelConfig[]) || [];
        const existingIndex = profiles.findIndex((p: TunnelConfig) => p.id === config.id);
        if (existingIndex >= 0) {
            profiles[existingIndex] = config;
        } else {
            profiles.push(config);
        }
        (store as any).set('profiles', profiles);
    });

    ipcMain.handle('profile:delete', async (_, id: string) => {
        const profiles = ((store as any).get('profiles') as TunnelConfig[]) || [];
        const newProfiles = profiles.filter((p: TunnelConfig) => p.id !== id);
        (store as any).set('profiles', newProfiles);
    });

    ipcMain.handle('profile:load-all', async () => {
        return (store as any).get('profiles');
    });

    // Private Keys handlers
    ipcMain.handle('privateKey:save', async (_, key: PrivateKey) => {
        const keys = ((store as any).get('privateKeys') as PrivateKey[]) || [];
        const existingIndex = keys.findIndex((k: PrivateKey) => k.id === key.id);
        if (existingIndex >= 0) {
            keys[existingIndex] = key;
        } else {
            keys.push(key);
        }
        (store as any).set('privateKeys', keys);
    });

    ipcMain.handle('privateKey:delete', async (_, id: string) => {
        const keys = ((store as any).get('privateKeys') as PrivateKey[]) || [];
        const newKeys = keys.filter((k: PrivateKey) => k.id !== id);
        (store as any).set('privateKeys', newKeys);
    });

    ipcMain.handle('privateKey:load-all', async () => {
        return (store as any).get('privateKeys') || [];
    });

    ipcMain.handle('privateKey:select-file', async () => {
        if (!mainWindow) return null;

        const result = await dialog.showOpenDialog(mainWindow, {
            properties: ['openFile'],
            filters: [
                { name: 'SSH Private Keys', extensions: ['*'] },
                { name: 'All Files', extensions: ['*'] }
            ],
            title: 'Select SSH Private Key'
        });

        if (result.canceled || result.filePaths.length === 0) {
            return null;
        }

        return result.filePaths[0];
    });

    // Tunnel Manager Events
    tunnelManager.on('status-change', (states) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('tunnel:status-change', states);
        }
    });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});