import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import Store from 'electron-store';
import * as path from 'path';
import * as os from 'os';
import { exec } from 'child_process';
import * as fs from 'fs';
import { TunnelManager } from './lib/TunnelManager';
import { TunnelConfig, PrivateKey, HostEntry, HostFolder } from './common/types';

// Must use require() for modules declared as 'commonjs' webpack externals
// eslint-disable-next-line @typescript-eslint/no-var-requires
const sudo = require('sudo-prompt');

// Define the store schema or type
interface StoreSchema {
    profiles: TunnelConfig[];
    privateKeys: PrivateKey[];
    hostFolders: HostFolder[];
}

const store = new Store<StoreSchema>({
    defaults: {
        profiles: [],
        privateKeys: [],
        hostFolders: []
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

    // Hosts Management handlers
    ipcMain.handle('hosts:get-all', async (): Promise<HostEntry[]> => {
        const hostsPath = process.platform === 'win32'
            ? 'C:\\Windows\\System32\\drivers\\etc\\hosts'
            : '/etc/hosts';
        try {
            const content = fs.readFileSync(hostsPath, 'utf-8');
            const entries: HostEntry[] = [];
            for (const line of content.split(/\r?\n/)) {
                const trimmed = line.trim();
                if (!trimmed || trimmed.startsWith('#')) continue;
                const parts = trimmed.split(/\s+/);
                if (parts.length >= 2) {
                    const ip = parts[0];
                    for (let i = 1; i < parts.length; i++) {
                        if (parts[i].startsWith('#')) break;
                        entries.push({ ip, host: parts[i] });
                    }
                }
            }
            return entries;
        } catch (err) {
            console.error('Failed to read hosts file:', err);
            return [];
        }
    });

    ipcMain.handle('hosts:add', async (_, ip: string, host: string): Promise<void> => {
        return new Promise((resolve, reject) => {
            if (process.platform === 'win32') {
                const hostsPath = 'C:\\Windows\\System32\\drivers\\etc\\hosts';
                const scriptPath = path.join(os.tmpdir(), `hosts-add-${Date.now()}.ps1`);
                const ps = [
                    `$f = '${hostsPath}'`,
                    `$c = [IO.File]::ReadAllText($f)`,
                    `if (-not $c.EndsWith("\`r\`n")) { $c += "\`r\`n" }`,
                    `$c += '${ip} ${host}' + "\`r\`n"`,
                    `[IO.File]::WriteAllText($f, $c)`,
                ].join('\n');
                fs.writeFileSync(scriptPath, ps, 'utf-8');
                const cmd = `powershell -ExecutionPolicy Bypass -File "${scriptPath}"`;

                sudo.exec(cmd, { name: 'SSH Tunnel Manager' }, (sudoErr: Error | null) => {
                    try { fs.unlinkSync(scriptPath); } catch (_e) { /* ignore */ }
                    if (sudoErr) reject(sudoErr);
                    else resolve();
                });
            } else {
                const cmd = `bash -c 'echo "${ip} ${host}" >> /etc/hosts'`;
                sudo.exec(cmd, { name: 'SSH Tunnel Manager' }, (sudoErr: Error | null) => {
                    if (sudoErr) reject(sudoErr);
                    else resolve();
                });
            }
        });
    });

    ipcMain.handle('hosts:remove', async (_, ip: string, host: string): Promise<void> => {
        return new Promise((resolve, reject) => {
            if (process.platform === 'win32') {
                const hostsPath = 'C:\\Windows\\System32\\drivers\\etc\\hosts';
                const reIp = ip.replace(/\./g, '\\.');
                const reHost = host.replace(/\./g, '\\.');
                const scriptPath = path.join(os.tmpdir(), `hosts-rm-${Date.now()}.ps1`);
                const ps = [
                    `$f = '${hostsPath}'`,
                    `$lines = [IO.File]::ReadAllLines($f)`,
                    `$pattern = '^\\s*${reIp}\\s+${reHost}\\s*$'`,
                    `$filtered = $lines | Where-Object { $_ -notmatch $pattern }`,
                    `[IO.File]::WriteAllLines($f, [string[]]$filtered)`,
                ].join('\n');
                fs.writeFileSync(scriptPath, ps, 'utf-8');
                const cmd = `powershell -ExecutionPolicy Bypass -File "${scriptPath}"`;

                sudo.exec(cmd, { name: 'SSH Tunnel Manager' }, (sudoErr: Error | null) => {
                    try { fs.unlinkSync(scriptPath); } catch (_e) { /* ignore */ }
                    if (sudoErr) reject(sudoErr);
                    else resolve();
                });
            } else {
                const reIp = ip.replace(/\./g, '\\.');
                const reHost = host.replace(/\./g, '\\.');
                const cmd = `sed -i '/^\\s*${reIp}\\s\\+${reHost}\\s*$/d' /etc/hosts`;
                sudo.exec(cmd, { name: 'SSH Tunnel Manager' }, (sudoErr: Error | null) => {
                    if (sudoErr) reject(sudoErr);
                    else resolve();
                });
            }
        });
    });

    ipcMain.handle('hosts:flush-dns', async (): Promise<string> => {
        return new Promise((resolve, reject) => {
            let cmd: string;
            const platform = process.platform;

            if (platform === 'win32') {
                // Windows - does not need admin privileges
                exec('ipconfig /flushdns', (err, stdout) => {
                    if (err) {
                        reject(err);
                    } else {
                        resolve(stdout.trim());
                    }
                });
                return;
            } else if (platform === 'darwin') {
                cmd = 'dscacheutil -flushcache && killall -HUP mDNSResponder';
            } else {
                // Linux
                cmd = 'systemd-resolve --flush-caches || resolvectl flush-caches || service nscd restart || true';
            }

            sudo.exec(cmd, { name: 'SSH Tunnel Manager' }, (err: Error | null, stdout?: string | Buffer) => {
                if (err) {
                    reject(err);
                } else {
                    resolve(stdout ? stdout.toString().trim() : 'DNS cache flushed successfully');
                }
            });
        });
    });

    // Host Folders handlers
    ipcMain.handle('hostFolders:load', async (): Promise<HostFolder[]> => {
        return ((store as any).get('hostFolders') as HostFolder[]) || [];
    });

    ipcMain.handle('hostFolders:save', async (_, folders: HostFolder[]): Promise<void> => {
        (store as any).set('hostFolders', folders);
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