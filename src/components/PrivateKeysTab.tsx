import React, { useState } from 'react';
import { PrivateKey } from '../common/types';
import { Plus, Key, Trash2, X, FolderOpen } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

const electron = (window as any).electron;

interface Props {
  privateKeys: PrivateKey[];
  onSave: (key: PrivateKey) => void;
  onDelete: (id: string) => void;
}

export const PrivateKeysTab: React.FC<Props> = ({ privateKeys, onSave, onDelete }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<PrivateKey | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [privateKeyPath, setPrivateKeyPath] = useState('');
  const [passphrase, setPassphrase] = useState('');

  const resetForm = () => {
    setName('');
    setPrivateKeyPath('');
    setPassphrase('');
    setEditingKey(null);
  };

  const openModal = (key?: PrivateKey) => {
    if (key) {
      setEditingKey(key);
      setName(key.name);
      setPrivateKeyPath(key.privateKeyPath);
      setPassphrase(key.passphrase || '');
    } else {
      resetForm();
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    resetForm();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const key: PrivateKey = {
      id: editingKey?.id || uuidv4(),
      name: name || privateKeyPath.split(/[\\/]/).pop() || 'Unnamed Key',
      privateKeyPath,
      passphrase: passphrase || undefined,
    };
    onSave(key);
    closeModal();
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this private key?')) {
      onDelete(id);
    }
  };

  const handleBrowseFile = async () => {
    const filePath = await electron.selectPrivateKeyFile();
    if (filePath) {
      setPrivateKeyPath(filePath);
      if (!name) {
        const fileName = filePath.split(/[\\/]/).pop() || 'Unnamed Key';
        setName(fileName);
      }
    }
  };

  const inputClassName = "w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none p-2.5 transition-all border";
  const labelClassName = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1";

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center">
          <h2 className="text-lg font-bold text-gray-800 dark:text-white tracking-tight">Private Keys</h2>
          <div className="ml-3 px-2 py-0.5 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full text-xs font-bold">
            {privateKeys.length}
          </div>
        </div>
        <button
          onClick={() => openModal()}
          className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-all shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/30 font-medium transform active:scale-95"
        >
          <Plus size={18} strokeWidth={2.5} />
          <span>Add Key</span>
        </button>
      </div>

      {privateKeys.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl p-12 text-center border border-gray-200 dark:border-gray-700 shadow-sm">
          <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <Key size={32} className="text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No private keys yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-sm mx-auto">Add your SSH private keys to use them for authentication in tunnel connections.</p>
          <button onClick={() => openModal()} className="text-blue-600 hover:text-blue-700 font-medium hover:underline">
            Add a private key &rarr;
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {privateKeys.map(key => (
            <div
              key={key.id}
              className="bg-white dark:bg-gray-800 rounded-xl p-5 border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="bg-amber-100 dark:bg-amber-900/30 p-3 rounded-lg">
                    <Key className="text-amber-600 dark:text-amber-400" size={24} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-white">{key.name}</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 font-mono">{key.privateKeyPath}</p>
                    {key.passphrase && (
                      <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                        Passphrase protected
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => openModal(key)}
                    className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                    title="Edit"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleDelete(key.id)}
                    className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md flex flex-col border border-gray-200 dark:border-gray-700">
            <div className="flex justify-between items-center p-6 border-b dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-800 dark:text-white">
                {editingKey ? 'Edit Private Key' : 'Add Private Key'}
              </h2>
              <button onClick={closeModal} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className={labelClassName}>Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className={inputClassName}
                  placeholder="My SSH Key"
                />
              </div>

              <div>
                <label className={labelClassName}>Private Key Path *</label>
                <div className="flex space-x-2">
                  <input
                    required
                    type="text"
                    value={privateKeyPath}
                    onChange={e => setPrivateKeyPath(e.target.value)}
                    className={inputClassName}
                    placeholder="C:\Users\user\.ssh\id_rsa"
                  />
                  <button
                    type="button"
                    onClick={handleBrowseFile}
                    className="px-3 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors flex items-center space-x-1 text-gray-700 dark:text-gray-300"
                    title="Browse for file"
                  >
                    <FolderOpen size={18} />
                  </button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Full path to your private key file (e.g., ~/.ssh/id_rsa)
                </p>
              </div>

              <div>
                <label className={labelClassName}>Passphrase (Optional)</label>
                <input
                  type="password"
                  value={passphrase}
                  onChange={e => setPassphrase(e.target.value)}
                  className={inputClassName}
                  placeholder="Key passphrase if encrypted"
                />
              </div>

              <div className="pt-4 flex justify-end space-x-3 border-t dark:border-gray-700">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition font-medium bg-white dark:bg-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition shadow-lg shadow-blue-500/30 font-medium"
                >
                  {editingKey ? 'Save Changes' : 'Add Key'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

