import React, { useState, useEffect } from 'react';
import { TunnelConfig, TunnelDirection, AuthType, PrivateKey } from '../common/types';
import { v4 as uuidv4 } from 'uuid';
import { X, FolderOpen } from 'lucide-react';

const electron = (window as any).electron;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (config: TunnelConfig, savePermanent: boolean) => void;
  onSaveOnly?: (config: TunnelConfig) => void;
  tunnelToEdit?: TunnelConfig | null;
  privateKeys: PrivateKey[];
}

export const AddTunnelModal: React.FC<Props> = ({ isOpen, onClose, onSave, onSaveOnly, tunnelToEdit, privateKeys }) => {
  const [name, setName] = useState('');
  const [sshHost, setSshHost] = useState('');
  const [sshPort, setSshPort] = useState(22);
  const [sshUsername, setSshUsername] = useState('root');
  const [authType, setAuthType] = useState<AuthType>('PASSWORD');
  const [password, setPassword] = useState('');
  const [privateKeyId, setPrivateKeyId] = useState('');
  const [privateKeyPath, setPrivateKeyPath] = useState('');
  const [passphrase, setPassphrase] = useState('');
  
  const [direction, setDirection] = useState<TunnelDirection>('LOCAL');
  const [srcAddr, setSrcAddr] = useState('0.0.0.0');
  const [srcPort, setSrcPort] = useState(8080);
  const [dstAddr, setDstAddr] = useState('localhost');
  const [dstPort, setDstPort] = useState(80);

  const [savePermanent, setSavePermanent] = useState(false);

  // Effect to populate form when editing or reset when opening new
  useEffect(() => {
      if (isOpen) {
          if (tunnelToEdit) {
              setName(tunnelToEdit.name || '');
              setSshHost(tunnelToEdit.sshHost);
              setSshPort(tunnelToEdit.sshPort);
              setSshUsername(tunnelToEdit.sshUsername);
              setAuthType(tunnelToEdit.authType);
              setPassword(tunnelToEdit.password || '');
              setPrivateKeyId(tunnelToEdit.privateKeyId || '');
              setPrivateKeyPath(tunnelToEdit.privateKeyPath || '');
              setPassphrase(tunnelToEdit.passphrase || '');
              setDirection(tunnelToEdit.direction);
              setSrcAddr(tunnelToEdit.srcAddr);
              setSrcPort(tunnelToEdit.srcPort);
              setDstAddr(tunnelToEdit.dstAddr || 'localhost');
              setDstPort(tunnelToEdit.dstPort || 80);
              setSavePermanent(!tunnelToEdit.isTemporary);
          } else {
              // Reset defaults for new connection
              setName('');
              setSshHost('');
              setSshPort(22);
              setSshUsername('root');
              setAuthType('PASSWORD');
              setPassword('');
              setPrivateKeyId('');
              setPrivateKeyPath('');
              setPassphrase('');
              setDirection('LOCAL');
              setSrcAddr('0.0.0.0');
              setSrcPort(8080);
              setDstAddr('localhost');
              setDstPort(80);
              setSavePermanent(false);
          }
      }
  }, [isOpen, tunnelToEdit]);

  if (!isOpen) return null;

  const handleBrowseFile = async () => {
    const filePath = await electron.selectPrivateKeyFile();
    if (filePath) {
      setPrivateKeyPath(filePath);
      setPrivateKeyId(''); // Clear selected key from dropdown
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Get key data from selected key if using KEY auth
    const selectedKey = privateKeys.find(k => k.id === privateKeyId);
    const keyPath = selectedKey?.privateKeyPath || privateKeyPath;
    const keyPassphrase = selectedKey?.passphrase || passphrase;

    const config: TunnelConfig = {
      id: tunnelToEdit ? tunnelToEdit.id : uuidv4(), // Preserve ID if editing
      name: name || `${sshHost}:${srcPort}`,
      sshHost,
      sshPort,
      sshUsername,
      authType,
      password,
      privateKeyId: privateKeyId || undefined,
      privateKeyPath: keyPath,
      passphrase: keyPassphrase,
      direction,
      srcAddr,
      srcPort,
      dstAddr,
      dstPort,
      isTemporary: !savePermanent
    };
    onSave(config, savePermanent);
    onClose();
  };

  const handleSaveOnly = () => {
    if (!onSaveOnly) return;

    // Get key data from selected key if using KEY auth
    const selectedKey = privateKeys.find(k => k.id === privateKeyId);
    const keyPath = selectedKey?.privateKeyPath || privateKeyPath;
    const keyPassphrase = selectedKey?.passphrase || passphrase;

    const config: TunnelConfig = {
      id: tunnelToEdit ? tunnelToEdit.id : uuidv4(),
      name: name || `${sshHost}:${srcPort}`,
      sshHost,
      sshPort,
      sshUsername,
      authType,
      password,
      privateKeyId: privateKeyId || undefined,
      privateKeyPath: keyPath,
      passphrase: keyPassphrase,
      direction,
      srcAddr,
      srcPort,
      dstAddr,
      dstPort,
      isTemporary: false // Always save as permanent when saving only
    };
    onSaveOnly(config);
    onClose();
  };

  const inputClassName = "w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none p-2.5 transition-all border";
  const labelClassName = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1";

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto flex flex-col border border-gray-200 dark:border-gray-700">
        <div className="flex justify-between items-center p-6 border-b dark:border-gray-700 bg-white dark:bg-gray-800 sticky top-0 z-10">
          <h2 className="text-2xl font-bold text-gray-800 dark:text-white">
              {tunnelToEdit ? 'Edit SSH Tunnel' : 'New SSH Tunnel'}
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* General Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <div className="flex flex-col">
                <label className={labelClassName}>Name (Optional)</label>
                <input 
                    type="text" 
                    value={name} 
                    onChange={e => setName(e.target.value)} 
                    className={inputClassName} 
                    placeholder="My Web Server" 
                />
             </div>
             <div className="flex items-center pt-6">
                <label className="inline-flex items-center cursor-pointer group">
                    <input 
                        type="checkbox" 
                        id="savePermanent" 
                        checked={savePermanent} 
                        onChange={e => setSavePermanent(e.target.checked)} 
                        className="h-5 w-5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer transition bg-white dark:bg-gray-700" 
                    />
                    <span className="ml-3 text-sm font-medium text-gray-900 dark:text-gray-300 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">Save as Preset</span>
                </label>
             </div>
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 my-4"></div>
          
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                <span className="bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 text-xs px-2 py-1 rounded uppercase tracking-wide mr-2">Step 1</span>
                SSH Connection
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6">
                    <label className={labelClassName}>Host</label>
                    <input 
                        required 
                        type="text" 
                        value={sshHost} 
                        onChange={e => setSshHost(e.target.value)} 
                        className={inputClassName} 
                        placeholder="example.com" 
                    />
                </div>
                <div className="md:col-span-2">
                    <label className={labelClassName}>Port</label>
                    <input 
                        required 
                        type="number" 
                        value={sshPort} 
                        onChange={e => setSshPort(Number(e.target.value))} 
                        className={inputClassName} 
                    />
                </div>
                <div className="md:col-span-4">
                    <label className={labelClassName}>Username</label>
                    <input 
                        required 
                        type="text" 
                        value={sshUsername} 
                        onChange={e => setSshUsername(e.target.value)} 
                        className={inputClassName} 
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div>
                    <label className={labelClassName}>Auth Type</label>
                    <select 
                        value={authType} 
                        onChange={e => setAuthType(e.target.value as AuthType)} 
                        className={inputClassName}
                    >
                        <option value="PASSWORD" className="dark:bg-gray-800">Password</option>
                        <option value="KEY" className="dark:bg-gray-800">Private Key</option>
                    </select>
                </div>
                <div>
                    {authType === 'PASSWORD' ? (
                        <>
                            <label className={labelClassName}>Password</label>
                            <input 
                                type="password" 
                                value={password} 
                                onChange={e => setPassword(e.target.value)} 
                                className={inputClassName} 
                            />
                        </>
                    ) : (
                        <>
                            <label className={labelClassName}>Private Key</label>
                            {privateKeys.length > 0 ? (
                                <>
                                    <select
                                        value={privateKeyId}
                                        onChange={e => {
                                            setPrivateKeyId(e.target.value);
                                            if (e.target.value) {
                                                const key = privateKeys.find(k => k.id === e.target.value);
                                                if (key) {
                                                    setPrivateKeyPath(key.privateKeyPath);
                                                }
                                            }
                                        }}
                                        className={inputClassName}
                                    >
                                        <option value="" className="dark:bg-gray-800">-- Select a key or browse --</option>
                                        {privateKeys.map(key => (
                                            <option key={key.id} value={key.id} className="dark:bg-gray-800">
                                                {key.name}
                                            </option>
                                        ))}
                                    </select>
                                    <div className="mt-2 flex items-center space-x-2">
                                        <span className="text-xs text-gray-500 dark:text-gray-400">or</span>
                                        <button
                                            type="button"
                                            onClick={handleBrowseFile}
                                            className="flex items-center space-x-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium"
                                        >
                                            <FolderOpen size={14} />
                                            <span>Browse for file</span>
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="space-y-2">
                                    <div className="text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg border border-amber-200 dark:border-amber-700">
                                        No private keys saved. You can browse for a key file or add keys in "Private Keys" tab.
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleBrowseFile}
                                        className="flex items-center space-x-2 px-3 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors text-sm font-medium text-gray-700 dark:text-gray-300"
                                    >
                                        <FolderOpen size={16} />
                                        <span>Browse for key file</span>
                                    </button>
                                </div>
                            )}
                            {(privateKeyId || privateKeyPath) && (
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 font-mono break-all">
                                    {privateKeyId
                                        ? `📁 ${privateKeys.find(k => k.id === privateKeyId)?.privateKeyPath}`
                                        : `📁 ${privateKeyPath}`
                                    }
                                </p>
                            )}
                        </>
                    )}
                </div>
            </div>
          </div>

          <div className="border-t border-gray-200 dark:border-gray-700 my-4"></div>

          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                <span className="bg-purple-100 dark:bg-purple-900 text-purple-600 dark:text-purple-300 text-xs px-2 py-1 rounded uppercase tracking-wide mr-2">Step 2</span>
                Tunnel Configuration
            </h3>

            <div className="mb-4">
                <label className={labelClassName}>Direction</label>
                <div className="flex flex-col sm:flex-row gap-4">
                    <label className={`flex-1 relative flex items-center p-4 cursor-pointer rounded-lg border transition-colors ${direction === 'LOCAL' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-500' : 'border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 bg-white dark:bg-gray-800'}`}>
                        <input type="radio" value="LOCAL" checked={direction === 'LOCAL'} onChange={() => setDirection('LOCAL')} className="h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500 bg-white dark:bg-gray-700" />
                        <div className="ml-3">
                            <span className="block text-sm font-medium text-gray-900 dark:text-white">Local Forwarding (L)</span>
                            <span className="block text-xs text-gray-500 dark:text-gray-400 mt-1">Bind this machine's port to remote destination</span>
                        </div>
                    </label>
                    <label className={`flex-1 relative flex items-center p-4 cursor-pointer rounded-lg border transition-colors ${direction === 'REMOTE' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-500' : 'border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 bg-white dark:bg-gray-800'}`}>
                        <input type="radio" value="REMOTE" checked={direction === 'REMOTE'} onChange={() => setDirection('REMOTE')} className="h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500 bg-white dark:bg-gray-700" />
                        <div className="ml-3">
                            <span className="block text-sm font-medium text-gray-900 dark:text-white">Remote Forwarding (R)</span>
                            <span className="block text-xs text-gray-500 dark:text-gray-400 mt-1">Bind remote server's port to local destination</span>
                        </div>
                    </label>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50 dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-700">
                <div>
                    <h4 className="text-sm font-bold text-gray-700 dark:text-gray-200 mb-3 flex items-center">
                        <div className="w-2 h-2 rounded-full bg-green-500 mr-2"></div>
                        Source (Bind)
                    </h4>
                    <div className="space-y-3">
                        <div>
                            <label className="block text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold mb-1">Interface IP</label>
                            <input 
                                type="text" 
                                value={srcAddr} 
                                onChange={e => setSrcAddr(e.target.value)} 
                                className={inputClassName} 
                            />
                        </div>
                        <div>
                            <label className="block text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold mb-1">Port</label>
                            <input 
                                type="number" 
                                value={srcPort} 
                                onChange={e => setSrcPort(Number(e.target.value))} 
                                className={inputClassName} 
                            />
                        </div>
                    </div>
                </div>
                <div className="hidden md:flex items-center justify-center">
                </div>
                <div>
                    <h4 className="text-sm font-bold text-gray-700 dark:text-gray-200 mb-3 flex items-center">
                        <div className="w-2 h-2 rounded-full bg-red-500 mr-2"></div>
                        Destination
                    </h4>
                    <div className="space-y-3">
                        <div>
                            <label className="block text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold mb-1">Target Host</label>
                            <input 
                                type="text" 
                                value={dstAddr} 
                                onChange={e => setDstAddr(e.target.value)} 
                                className={inputClassName} 
                            />
                        </div>
                        <div>
                            <label className="block text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold mb-1">Target Port</label>
                            <input 
                                type="number" 
                                value={dstPort} 
                                onChange={e => setDstPort(Number(e.target.value))} 
                                className={inputClassName} 
                            />
                        </div>
                    </div>
                </div>
            </div>
          </div>

          <div className="pt-4 flex justify-end space-x-3 border-t dark:border-gray-700">
             <button 
                type="button" 
                onClick={onClose} 
                className="px-5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition font-medium bg-white dark:bg-gray-800"
             >
                Cancel
             </button>
             {onSaveOnly && savePermanent && (
               <button
                  type="button"
                  onClick={handleSaveOnly}
                  className="px-5 py-2.5 border border-blue-300 dark:border-blue-500 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition font-medium bg-white dark:bg-gray-800"
               >
                  Save Only
               </button>
             )}
             <button
                type="submit" 
                className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition shadow-lg shadow-blue-500/30 font-medium"
             >
                {savePermanent ? 'Save & Connect' : 'Connect Temporarily'}
             </button>
          </div>

        </form>
      </div>
    </div>
  );
};
