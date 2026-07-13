export type TunnelDirection = 'LOCAL' | 'REMOTE' | 'DYNAMIC';

export type AuthType = 'PASSWORD' | 'KEY' | 'AGENT';

export interface PrivateKey {
  id: string;
  name: string;
  privateKeyPath: string;
  passphrase?: string;
}

export interface TunnelConfig {
  id: string;
  name?: string; // For saved profiles
  
  // SSH Connection Details
  sshHost: string;
  sshPort: number;
  sshUsername: string;
  authType: AuthType;
  password?: string;
  privateKeyId?: string; // Reference to PrivateKey id
  privateKeyPath?: string; // Legacy support
  passphrase?: string;
  
  // Tunnel Details
  direction: TunnelDirection;
  
  // Bind (Source) - e.g., 0.0.0.0 or 127.0.0.1
  srcAddr: string; 
  srcPort: number;
  
  // Destination - e.g., localhost or internal-db
  dstAddr?: string; // Not needed for DYNAMIC
  dstPort?: number; // Not needed for DYNAMIC
  
  isTemporary: boolean;
}

export type TunnelStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR';

export interface TunnelState {
  config: TunnelConfig;
  status: TunnelStatus;
  error?: string;
}

export interface HostEntry {
  ip: string;
  host: string;
}

export interface HostFolder {
  id: string;
  name: string;
  /** Keys stored as "ip|||host" to uniquely identify entries */
  hostKeys: string[];
  collapsed: boolean;
}

export interface IpcApi {
  connect: (config: TunnelConfig) => Promise<void>;
  disconnect: (id: string) => Promise<void>;
  getTunnels: () => Promise<TunnelState[]>;
  saveProfile: (config: TunnelConfig) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  loadProfiles: () => Promise<TunnelConfig[]>;
  onStatusChange: (callback: (tunnels: TunnelState[]) => void) => () => void;
  removeStatusListener: () => void;
  // Private Keys
  savePrivateKey: (key: PrivateKey) => Promise<void>;
  deletePrivateKey: (id: string) => Promise<void>;
  loadPrivateKeys: () => Promise<PrivateKey[]>;
  selectPrivateKeyFile: () => Promise<string | null>;
  // Hosts
  getHosts: () => Promise<HostEntry[]>;
  addHost: (ip: string, host: string) => Promise<void>;
  removeHost: (ip: string, host: string) => Promise<void>;
  flushDns: () => Promise<string>;
  // Host Folders
  loadHostFolders: () => Promise<HostFolder[]>;
  saveHostFolders: (folders: HostFolder[]) => Promise<void>;
}
