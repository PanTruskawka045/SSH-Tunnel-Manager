import React, { useEffect, useState, useRef, useCallback } from 'react';
import { HostEntry, HostFolder } from '../common/types';
import { Plus, Trash2, X, Globe, RefreshCw, Search, FolderPlus, ChevronRight, ChevronDown, Pencil, Check, FolderOpen, GripVertical } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

const electron = (window as any).electron;

/** Unique key for a host entry used to associate it with a folder */
const hostKey = (entry: HostEntry) => `${entry.ip}|||${entry.host}`;

export const HostsTab: React.FC = () => {
  const [hosts, setHosts] = useState<HostEntry[]>([]);
  const [folders, setFolders] = useState<HostFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Form state
  const [newIp, setNewIp] = useState('127.0.0.1');
  const [newHost, setNewHost] = useState('');
  const [formError, setFormError] = useState('');

  // Folder rename state
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Drag state
  const [draggedHostKey, setDraggedHostKey] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [dragOverUngrouped, setDragOverUngrouped] = useState(false);

  // Feedback state
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Confirm dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    message: string;
    description?: string;
    onConfirm: () => void;
  } | null>(null);

  const showConfirm = (message: string, description: string | undefined, onConfirm: () => void) => {
    setConfirmDialog({ message, description, onConfirm });
  };

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const loadHosts = async () => {
    try {
      setLoading(true);
      const entries = await electron.getHosts();
      setHosts(entries);

      try {
        const savedFolders = await electron.loadHostFolders();
        setFolders(savedFolders || []);
      } catch (folderErr: any) {
        console.error('Failed to load host folders:', folderErr);
      }
    } catch (err: any) {
      showNotification('error', `Failed to load hosts: ${err.message || err}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHosts();
  }, []);

  const persistFolders = useCallback(async (newFolders: HostFolder[]) => {
    setFolders(newFolders);
    try {
      await electron.saveHostFolders(newFolders);
    } catch (err: any) {
      console.error('Failed to save folders', err);
    }
  }, []);

  // --- Folder actions ---
  const handleCreateFolder = () => {
    const newFolder: HostFolder = {
      id: uuidv4(),
      name: 'New Folder',
      hostKeys: [],
      collapsed: false,
    };
    const updated = [...folders, newFolder];
    persistFolders(updated);
    // Immediately start renaming
    setRenamingFolderId(newFolder.id);
    setRenameValue(newFolder.name);
    setTimeout(() => renameInputRef.current?.select(), 50);
  };

  const handleRenameFolder = (folderId: string) => {
    const folder = folders.find(f => f.id === folderId);
    if (!folder) return;
    setRenamingFolderId(folderId);
    setRenameValue(folder.name);
    setTimeout(() => renameInputRef.current?.select(), 50);
  };

  const handleRenameSubmit = (folderId: string) => {
    if (!renameValue.trim()) {
      setRenamingFolderId(null);
      return;
    }
    const updated = folders.map(f =>
      f.id === folderId ? { ...f, name: renameValue.trim() } : f
    );
    persistFolders(updated);
    setRenamingFolderId(null);
  };

  const handleDeleteFolder = (folderId: string) => {
    const folder = folders.find(f => f.id === folderId);
    showConfirm(
      'Delete folder?',
      `"${folder?.name || 'Folder'}" will be deleted. Host entries inside will be moved to ungrouped.`,
      () => {
        const updated = folders.filter(f => f.id !== folderId);
        persistFolders(updated);
      }
    );
  };

  const handleToggleFolder = (folderId: string) => {
    const updated = folders.map(f =>
      f.id === folderId ? { ...f, collapsed: !f.collapsed } : f
    );
    persistFolders(updated);
  };

  // --- Drag & Drop ---
  const handleDragStart = (key: string) => {
    setDraggedHostKey(key);
  };

  const handleDragEnd = () => {
    setDraggedHostKey(null);
    setDragOverFolderId(null);
    setDragOverUngrouped(false);
  };

  const handleDropOnFolder = (folderId: string) => {
    if (!draggedHostKey) return;
    // Remove from all folders first
    let updated = folders.map(f => ({
      ...f,
      hostKeys: f.hostKeys.filter(k => k !== draggedHostKey)
    }));
    // Add to target folder
    updated = updated.map(f =>
      f.id === folderId
        ? { ...f, hostKeys: [...f.hostKeys, draggedHostKey], collapsed: false }
        : f
    );
    persistFolders(updated);
    setDraggedHostKey(null);
    setDragOverFolderId(null);
  };

  const handleDropOnUngrouped = () => {
    if (!draggedHostKey) return;
    // Remove from all folders
    const updated = folders.map(f => ({
      ...f,
      hostKeys: f.hostKeys.filter(k => k !== draggedHostKey)
    }));
    persistFolders(updated);
    setDraggedHostKey(null);
    setDragOverUngrouped(false);
  };

  // --- Host CRUD ---
  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!newIp.trim() || !newHost.trim()) {
      setFormError('Both IP address and hostname are required.');
      return;
    }

    const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
    const ipv6Regex = /^[0-9a-fA-F:]+$/;
    if (!ipv4Regex.test(newIp.trim()) && !ipv6Regex.test(newIp.trim())) {
      setFormError('Please enter a valid IP address.');
      return;
    }

    try {
      await electron.addHost(newIp.trim(), newHost.trim());
      showNotification('success', `Added ${newHost.trim()} → ${newIp.trim()}`);
      setNewIp('127.0.0.1');
      setNewHost('');
      setIsModalOpen(false);
      await loadHosts();
    } catch (err: any) {
      showNotification('error', `Failed to add host entry: ${err.message || err}`);
    }
  };

  const handleRemove = async (entry: HostEntry) => {
    showConfirm(
      'Remove host entry?',
      `"${entry.host}" (${entry.ip}) will be removed from the hosts file.`,
      async () => {
        try {
          await electron.removeHost(entry.ip, entry.host);
          // Also clean up from folders
          const key = hostKey(entry);
          const updatedFolders = folders.map(f => ({
            ...f,
            hostKeys: f.hostKeys.filter(k => k !== key)
          }));
          persistFolders(updatedFolders);
          showNotification('success', `Removed ${entry.host}`);
          await loadHosts();
        } catch (err: any) {
          showNotification('error', `Failed to remove host entry: ${err.message || err}`);
        }
      }
    );
  };

  const handleFlushDns = async () => {
    try {
      const result = await electron.flushDns();
      showNotification('success', result || 'DNS cache flushed successfully');
    } catch (err: any) {
      showNotification('error', `Failed to flush DNS: ${err.message || err}`);
    }
  };

  // --- Computed data ---
  const allFolderHostKeys = new Set(folders.flatMap(f => f.hostKeys));

  // Sorted folders alphabetically
  const sortedFolders = [...folders].sort((a, b) => a.name.localeCompare(b.name));

  const matchesSearch = (entry: HostEntry) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return entry.ip.toLowerCase().includes(q) || entry.host.toLowerCase().includes(q);
  };

  const hostsByKey = new Map<string, HostEntry>();
  hosts.forEach(h => hostsByKey.set(hostKey(h), h));

  // Set of existing host keys (for cleaning stale folder references)
  const existingKeys = new Set(hosts.map(h => hostKey(h)));

  const ungroupedHosts = hosts.filter(h => !allFolderHostKeys.has(hostKey(h)));
  const filteredUngrouped = ungroupedHosts.filter(matchesSearch);

  const inputClassName = "w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none p-2.5 transition-all border";
  const labelClassName = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1";

  // --- Render a single host card ---
  const renderHostCard = (entry: HostEntry, index: number) => {
    const key = hostKey(entry);
    return (
      <div
        key={`${key}-${index}`}
        draggable
        onDragStart={() => handleDragStart(key)}
        onDragEnd={handleDragEnd}
        className={`bg-white dark:bg-gray-800 rounded-xl p-4 border shadow-sm hover:shadow-md transition-all cursor-grab active:cursor-grabbing ${
          draggedHostKey === key
            ? 'border-blue-400 opacity-50 scale-95'
            : 'border-gray-200 dark:border-gray-700'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3 min-w-0 flex-1">
            <GripVertical size={16} className="text-gray-400 flex-shrink-0" />
            <div className="bg-emerald-100 dark:bg-emerald-900/30 p-2.5 rounded-lg flex-shrink-0">
              <Globe className="text-emerald-600 dark:text-emerald-400" size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-gray-900 dark:text-white truncate">{entry.host}</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 font-mono">{entry.ip}</p>
            </div>
          </div>
          <button
            onClick={() => handleRemove(entry)}
            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors flex-shrink-0"
            title="Remove entry"
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      {/* Notification toast */}
      {notification && (
        <div className={`fixed top-4 right-4 z-50 px-5 py-3 rounded-xl shadow-lg font-medium text-sm flex items-center space-x-2 transition-all ${
          notification.type === 'success'
            ? 'bg-green-600 text-white shadow-green-600/30'
            : 'bg-red-600 text-white shadow-red-600/30'
        }`}>
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="ml-2 hover:opacity-80">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center">
          <h2 className="text-lg font-bold text-gray-800 dark:text-white tracking-tight">Hosts</h2>
          <div className="ml-3 px-2 py-0.5 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs font-bold">
            {hosts.length}
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={handleFlushDns}
            className="flex items-center space-x-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all font-medium bg-white dark:bg-gray-800"
            title="Flush DNS Cache"
          >
            <RefreshCw size={18} />
            <span>Flush DNS</span>
          </button>
          <button
            onClick={loadHosts}
            className="flex items-center space-x-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all font-medium bg-white dark:bg-gray-800"
            title="Reload hosts file"
          >
            <RefreshCw size={18} />
            <span>Reload</span>
          </button>
          <button
            onClick={handleCreateFolder}
            className="flex items-center space-x-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all font-medium bg-white dark:bg-gray-800"
            title="Create folder"
          >
            <FolderPlus size={18} />
            <span>New Folder</span>
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-all shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/30 font-medium transform active:scale-95"
          >
            <Plus size={18} strokeWidth={2.5} />
            <span>Add Entry</span>
          </button>
        </div>
      </div>

      {/* Search bar */}
      {hosts.length > 0 && (
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search hosts..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all"
          />
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-12 text-center border border-gray-200 dark:border-gray-700 shadow-sm">
          <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-500 dark:text-gray-400 font-medium">Loading hosts file...</p>
        </div>
      ) : hosts.length === 0 && folders.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-12 text-center border border-gray-200 dark:border-gray-700 shadow-sm">
          <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <Globe size={32} className="text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No host entries found</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-sm mx-auto">Add custom host entries to map hostnames to IP addresses on your system.</p>
          <button onClick={() => setIsModalOpen(true)} className="text-blue-600 hover:text-blue-700 font-medium hover:underline">
            Add a host entry &rarr;
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Folders — sorted alphabetically, always at top */}
          {sortedFolders.length > 0 && (
            <div className="space-y-3">
              {sortedFolders.map(folder => {
                const folderEntries = folder.hostKeys
                  .map(k => hostsByKey.get(k))
                  .filter((e): e is HostEntry => !!e && existingKeys.has(hostKey(e)));
                const filteredEntries = folderEntries.filter(matchesSearch);

                // If searching and no matches in this folder, hide it
                if (searchQuery.trim() && filteredEntries.length === 0) return null;

                return (
                  <div
                    key={folder.id}
                    className={`rounded-xl border transition-all ${
                      dragOverFolderId === folder.id
                        ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/10 shadow-md shadow-blue-500/10'
                        : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'
                    }`}
                    onDragOver={e => { e.preventDefault(); setDragOverFolderId(folder.id); }}
                    onDragLeave={() => setDragOverFolderId(null)}
                    onDrop={e => { e.preventDefault(); handleDropOnFolder(folder.id); }}
                  >
                    {/* Folder header */}
                    <div className="flex items-center justify-between px-4 py-3">
                      <div className="flex items-center space-x-3 flex-1 min-w-0">
                        <button
                          onClick={() => handleToggleFolder(folder.id)}
                          className="p-1 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 rounded transition-colors"
                        >
                          {folder.collapsed ? <ChevronRight size={18} /> : <ChevronDown size={18} />}
                        </button>
                        <div className="bg-blue-100 dark:bg-blue-900/30 p-2 rounded-lg flex-shrink-0">
                          <FolderOpen className="text-blue-600 dark:text-blue-400" size={18} />
                        </div>
                        {renamingFolderId === folder.id ? (
                          <form
                            onSubmit={e => { e.preventDefault(); handleRenameSubmit(folder.id); }}
                            className="flex items-center space-x-2 flex-1"
                          >
                            <input
                              ref={renameInputRef}
                              type="text"
                              value={renameValue}
                              onChange={e => setRenameValue(e.target.value)}
                              onBlur={() => handleRenameSubmit(folder.id)}
                              onKeyDown={e => { if (e.key === 'Escape') setRenamingFolderId(null); }}
                              className="flex-1 px-2 py-1 rounded-md border border-blue-400 bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500/30"
                              autoFocus
                            />
                            <button
                              type="submit"
                              className="p-1 text-green-600 hover:text-green-700 rounded"
                            >
                              <Check size={16} />
                            </button>
                          </form>
                        ) : (
                          <div className="flex items-center space-x-2 min-w-0">
                            <h3 className="font-semibold text-gray-900 dark:text-white truncate">{folder.name}</h3>
                            <div className="px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs font-bold">
                              {folderEntries.length}
                            </div>
                          </div>
                        )}
                      </div>
                      {renamingFolderId !== folder.id && (
                        <div className="flex items-center space-x-1 flex-shrink-0">
                          <button
                            onClick={() => handleRenameFolder(folder.id)}
                            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                            title="Rename folder"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteFolder(folder.id)}
                            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            title="Delete folder"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Folder content */}
                    {!folder.collapsed && (
                      <div className="px-4 pb-4">
                        {filteredEntries.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-gray-300 dark:border-gray-600 p-4 text-center text-sm text-gray-400 dark:text-gray-500">
                            {folderEntries.length === 0
                              ? 'Drag host entries here to organize them'
                              : 'No entries match your search'}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 gap-2">
                            {filteredEntries.map((entry, i) => renderHostCard(entry, i))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Ungrouped hosts */}
          {(filteredUngrouped.length > 0 || (!searchQuery.trim() && ungroupedHosts.length === 0 && hosts.length > 0)) && (
            <section
              onDragOver={e => { e.preventDefault(); setDragOverUngrouped(true); }}
              onDragLeave={() => setDragOverUngrouped(false)}
              onDrop={e => { e.preventDefault(); handleDropOnUngrouped(); }}
            >
              {sortedFolders.length > 0 && (
                <div className="flex items-center mb-3">
                  <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Ungrouped</h3>
                  <div className="ml-2 px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs font-bold">
                    {ungroupedHosts.length}
                  </div>
                </div>
              )}
              <div className={`grid grid-cols-1 gap-3 rounded-xl p-1 transition-all ${
                dragOverUngrouped
                  ? 'bg-blue-50 dark:bg-blue-900/10 ring-2 ring-blue-400 ring-inset'
                  : ''
              }`}>
                {filteredUngrouped.length === 0 && searchQuery.trim() ? (
                  <div className="bg-white dark:bg-gray-800 rounded-xl p-8 text-center border border-dashed border-gray-300 dark:border-gray-700">
                    <p className="text-gray-400 dark:text-gray-500 font-medium">No ungrouped entries match your search.</p>
                  </div>
                ) : filteredUngrouped.length === 0 ? null : (
                  filteredUngrouped.map((entry, index) => renderHostCard(entry, index))
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Add Entry Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md flex flex-col border border-gray-200 dark:border-gray-700">
            <div className="flex justify-between items-center p-6 border-b dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-800 dark:text-white">Add Host Entry</h2>
              <button
                onClick={() => { setIsModalOpen(false); setFormError(''); }}
                className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleAdd} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm">
                  {formError}
                </div>
              )}

              <div>
                <label className={labelClassName}>IP Address *</label>
                <input
                  required
                  type="text"
                  value={newIp}
                  onChange={e => setNewIp(e.target.value)}
                  className={inputClassName}
                  placeholder="127.0.0.1"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  IPv4 or IPv6 address to map the hostname to
                </p>
              </div>

              <div>
                <label className={labelClassName}>Hostname *</label>
                <input
                  required
                  type="text"
                  value={newHost}
                  onChange={e => setNewHost(e.target.value)}
                  className={inputClassName}
                  placeholder="myapp.local"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  The hostname that will resolve to the IP address above
                </p>
              </div>

              <div className="pt-4 flex justify-end space-x-3 border-t dark:border-gray-700">
                <button
                  type="button"
                  onClick={() => { setIsModalOpen(false); setFormError(''); }}
                  className="px-5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition font-medium bg-white dark:bg-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition shadow-lg shadow-blue-500/30 font-medium"
                >
                  Add Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Confirm Dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-sm flex flex-col border border-gray-200 dark:border-gray-700">
            <div className="p-6 text-center">
              <div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="text-red-600 dark:text-red-400" size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{confirmDialog.message}</h3>
              {confirmDialog.description && (
                <p className="text-sm text-gray-500 dark:text-gray-400">{confirmDialog.description}</p>
              )}
            </div>
            <div className="flex space-x-3 px-6 pb-6">
              <button
                onClick={() => setConfirmDialog(null)}
                className="flex-1 px-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition font-medium bg-white dark:bg-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={() => { confirmDialog.onConfirm(); setConfirmDialog(null); }}
                className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition shadow-lg shadow-red-500/30 font-medium"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

