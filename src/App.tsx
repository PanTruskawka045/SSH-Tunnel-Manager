import React, { useEffect, useState } from 'react';
import { IpcApi, TunnelConfig, TunnelState, PrivateKey } from './common/types';
import { AddTunnelModal } from './components/AddTunnelModal';
import { TunnelItem } from './components/TunnelItem';
import { PrivateKeysTab } from './components/PrivateKeysTab';
import { HostsTab } from './components/HostsTab';
import { Plus, Key, Cable, Globe } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

const electron = (window as any).electron as IpcApi;

type TabType = 'tunnels' | 'keys' | 'hosts';

export default function App() {
  const [activeTunnels, setActiveTunnels] = useState<TunnelState[]>([]);
  const [savedProfiles, setSavedProfiles] = useState<TunnelConfig[]>([]);
  const [privateKeys, setPrivateKeys] = useState<PrivateKey[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<TunnelConfig | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('tunnels');

  useEffect(() => {
    // Load initial data
    electron.getTunnels().then(setActiveTunnels);
    electron.loadProfiles().then(setSavedProfiles);
    electron.loadPrivateKeys().then(setPrivateKeys);

    // Listen for status changes
    const cleanup = electron.onStatusChange((tunnels: TunnelState[]) => {
        setActiveTunnels(tunnels);
    });

    return () => {
        cleanup();
        electron.removeStatusListener();
    }
  }, []);

  const handleSaveTunnel = async (config: TunnelConfig, savePermanent: boolean) => {
      if (savePermanent) {
          await electron.saveProfile(config);
          setSavedProfiles(await electron.loadProfiles());
      }
      await electron.connect(config);
  };

  const handleSaveOnly = async (config: TunnelConfig) => {
      await electron.saveProfile(config);
      setSavedProfiles(await electron.loadProfiles());
  };

  const handleEdit = (config: TunnelConfig) => {
      setEditingConfig(config);
      setIsModalOpen(true);
  };

  const handleConnect = async (config: TunnelConfig) => {
      await electron.connect(config);
  };

  const handleDisconnect = async (id: string) => {
      await electron.disconnect(id);
  };

  const handleDelete = async (id: string) => {
      await electron.deleteProfile(id);
      setSavedProfiles(await electron.loadProfiles());
  };

  const handleSavePrivateKey = async (key: PrivateKey) => {
      await electron.savePrivateKey(key);
      setPrivateKeys(await electron.loadPrivateKeys());
  };

  const handleDeletePrivateKey = async (id: string) => {
      await electron.deletePrivateKey(id);
      setPrivateKeys(await electron.loadPrivateKeys());
  };

  const handleDuplicate = async (config: TunnelConfig) => {
      const newConfig: TunnelConfig = {
          ...config,
          id: uuidv4(),
          name: `${config.name} (Copy)`
      };
      await electron.saveProfile(newConfig);
      setSavedProfiles(await electron.loadProfiles());
  };

  // Derived state
  const temporaryTunnels = activeTunnels.filter(t => t.config.isTemporary);
  
  const savedTunnelItems = savedProfiles.map(profile => {
      const active = activeTunnels.find(t => t.config.id === profile.id);
      return {
          config: profile,
          status: active ? active.status : 'DISCONNECTED' as const,
          error: active?.error
      };
  });

  return (
    <div className="h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white flex flex-col font-sans">
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700 z-10 sticky top-0">
          <div className="max-w-5xl mx-auto px-6 py-4 flex justify-between items-center">
              <div className="flex items-center space-x-3">
                  <div className="bg-blue-600 p-2 rounded-lg shadow-lg shadow-blue-500/30">
                     <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                  </div>
                  <div>
                      <h1 className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">Tunnel Manager</h1>
                      <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Secure SSH Forwarding</p>
                  </div>
              </div>
          </div>
          {/* Tabs */}
          <div className="max-w-5xl mx-auto px-6">
              <nav className="flex space-x-1" aria-label="Tabs">
                  <button
                      onClick={() => setActiveTab('tunnels')}
                      className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                          activeTab === 'tunnels'
                              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 hover:border-gray-300'
                      }`}
                  >
                      <Cable size={18} />
                      <span>Tunnels</span>
                  </button>
                  <button
                      onClick={() => setActiveTab('keys')}
                      className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                          activeTab === 'keys'
                              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 hover:border-gray-300'
                      }`}
                  >
                      <Key size={18} />
                      <span>Private Keys</span>
                  </button>
                  <button
                      onClick={() => setActiveTab('hosts')}
                      className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                          activeTab === 'hosts'
                              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 hover:border-gray-300'
                      }`}
                  >
                      <Globe size={18} />
                      <span>Hosts</span>
                  </button>
              </nav>
          </div>
      </header>

      <main className="flex-1 overflow-y-auto overflow-x-hidden p-6">
          {activeTab === 'tunnels' ? (
          <div className="max-w-5xl mx-auto space-y-10 pb-10">
              
              {/* Temporary Section */}
              <section>
                  <div className="flex items-center justify-between mb-5">
                      <div className="flex items-center">
                          <h2 className="text-lg font-bold text-gray-800 dark:text-white tracking-tight">Active Sessions</h2>
                          <div className="ml-3 px-2 py-0.5 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs font-bold">
                              {temporaryTunnels.length}
                          </div>
                      </div>
                      <button
                        onClick={() => { setEditingConfig(null); setIsModalOpen(true); }}
                        className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-all shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/30 font-medium transform active:scale-95"
                      >
                          <Plus size={18} strokeWidth={2.5} />
                          <span>New Connection</span>
                      </button>
                  </div>
                  
                  {temporaryTunnels.length === 0 ? (
                      <div className="bg-white dark:bg-gray-800 rounded-xl p-8 text-center border border-dashed border-gray-300 dark:border-gray-700">
                          <p className="text-gray-400 dark:text-gray-500 font-medium">No active temporary connections running.</p>
                      </div>
                  ) : (
                      <div className="grid grid-cols-1 gap-4">
                          {temporaryTunnels.map(t => (
                              <TunnelItem 
                                key={t.config.id} 
                                config={t.config} 
                                status={t.status}
                                error={t.error}
                                onDisconnect={() => handleDisconnect(t.config.id)}
                                onConnect={() => handleConnect(t.config)}
                              />
                          ))}
                      </div>
                  )}
              </section>

              {/* Saved Section */}
              <section>
                  <div className="flex items-center mb-5">
                      <h2 className="text-lg font-bold text-gray-800 dark:text-white tracking-tight">Saved Presets</h2>
                      <div className="ml-3 px-2 py-0.5 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs font-bold">
                          {savedTunnelItems.length}
                      </div>
                  </div>

                  {savedTunnelItems.length === 0 ? (
                       <div className="bg-white dark:bg-gray-800 rounded-xl p-12 text-center border border-gray-200 dark:border-gray-700 shadow-sm">
                           <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                               <Plus size={32} className="text-gray-400" />
                           </div>
                           <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No presets yet</h3>
                           <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-sm mx-auto">Create your first SSH tunnel configuration to save it for quick access later.</p>
                           <button onClick={() => { setEditingConfig(null); setIsModalOpen(true); }} className="text-blue-600 hover:text-blue-700 font-medium hover:underline">
                               Create a preset &rarr;
                           </button>
                       </div>
                  ) : (
                      <div className="grid grid-cols-1 gap-4">
                          {savedTunnelItems.map(item => (
                              <TunnelItem 
                                key={item.config.id} 
                                config={item.config} 
                                status={item.status}
                                error={item.error}
                                onConnect={() => handleConnect(item.config)}
                                onDisconnect={() => handleDisconnect(item.config.id)}
                                onDelete={() => handleDelete(item.config.id)}
                                onEdit={() => handleEdit(item.config)}
                                onDuplicate={() => handleDuplicate(item.config)}
                              />
                          ))}
                      </div>
                  )}
              </section>

          </div>
          ) : activeTab === 'keys' ? (
            <PrivateKeysTab
              privateKeys={privateKeys}
              onSave={handleSavePrivateKey}
              onDelete={handleDeletePrivateKey}
            />
          ) : (
            <HostsTab />
          )}
      </main>

      <AddTunnelModal 
        isOpen={isModalOpen} 
        onClose={() => { setIsModalOpen(false); setEditingConfig(null); }} 
        onSave={handleSaveTunnel}
        onSaveOnly={handleSaveOnly}
        tunnelToEdit={editingConfig}
        privateKeys={privateKeys}
      />
    </div>
  );
}
