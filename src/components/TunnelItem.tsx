import React, { useState } from 'react';
import { TunnelState, TunnelConfig } from '../common/types';
import { Play, Square, Trash2, Globe, ArrowRight, Activity, AlertCircle, Pencil, Terminal, Copy, Check } from 'lucide-react';

interface Props {
  config: TunnelConfig;
  status: TunnelState['status'];
  error?: string;
  onConnect: () => void;
  onDisconnect: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
  onDuplicate?: () => void;
}

export const TunnelItem: React.FC<Props> = ({ config, status, error, onConnect, onDisconnect, onDelete, onEdit, onDuplicate }) => {
  const [showCommand, setShowCommand] = useState(false);
  const [copied, setCopied] = useState(false);
  const isConnected = status === 'CONNECTED';
  const isConnecting = status === 'CONNECTING';
  const isError = status === 'ERROR';

  const generateCommand = () => {
      const portPart = config.direction === 'LOCAL'
        ? `-L ${config.srcAddr}:${config.srcPort}:${config.dstAddr}:${config.dstPort}`
        : `-R ${config.srcAddr}:${config.srcPort}:${config.dstAddr}:${config.dstPort}`; // Note: Remote forwarding syntax often binds on remote, standard ssh might be slightly different for bind address depending on sshd_config GatewayPorts. Using standard format here.

      const authPart = config.authType === 'KEY' && config.privateKeyPath ? `-i "${config.privateKeyPath}"` : '';
      const hostPart = `${config.sshUsername}@${config.sshHost}`;
      const portFlag = config.sshPort !== 22 ? `-p ${config.sshPort}` : '';

      return `ssh -N ${authPart} ${portPart} ${portFlag} ${hostPart}`;
  };

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(generateCommand());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy command:', err);
    }
  };

  return (
    <div className={`
        group relative overflow-hidden bg-white dark:bg-gray-800 p-5 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 border border-gray-100 dark:border-gray-700
        ${isConnected ? 'border-l-4 border-l-green-500' : isError ? 'border-l-4 border-l-red-500' : 'border-l-4 border-l-gray-300 dark:border-l-gray-600'}
    `}>
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-4">
            <div className={`mt-1 p-2.5 rounded-lg shrink-0 transition-colors ${
                isConnected ? 'bg-green-50 text-green-600 dark:bg-green-900/20 dark:text-green-400' : 
                isError ? 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400' :
                'bg-gray-50 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
            }`}>
               {isError ? <AlertCircle size={24} /> : <Globe size={24} />}
            </div>

            <div>
               <div className="flex items-center space-x-2">
                   <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 leading-tight">
                       {config.name || config.sshHost}
                   </h3>
                   {config.isTemporary && (
                       <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-gray-500 uppercase tracking-wide">Temp</span>
                   )}
               </div>

               <div className="mt-2 text-sm text-gray-500 dark:text-gray-400 font-mono flex items-center flex-wrap gap-x-3 gap-y-1">
                  <div className="flex items-center" title="Direction">
                      <span className={`font-bold mr-1 ${config.direction === 'LOCAL' ? 'text-blue-600' : 'text-purple-600'}`}>
                          {config.direction === 'LOCAL' ? 'LOCAL' : 'REMOTE'}
                      </span>
                  </div>
                  <div className="flex items-center space-x-1.5 bg-gray-50 dark:bg-gray-700 px-2 py-0.5 rounded border border-gray-200 dark:border-gray-600">
                      <span className="text-gray-700 dark:text-gray-300">{config.srcAddr}:{config.srcPort}</span>
                      <ArrowRight size={12} className="text-gray-500 dark:text-gray-400" />
                      <span className="text-gray-700 dark:text-gray-300">{config.dstAddr}:{config.dstPort}</span>
                  </div>
               </div>

               <div className="mt-1 text-xs text-gray-400 flex items-center space-x-1">
                  <span>via</span>
                  <span className="font-medium text-gray-500 dark:text-gray-400">{config.sshUsername}@{config.sshHost}:{config.sshPort}</span>
               </div>

               {error && (
                   <div className="mt-3 text-xs text-red-600 bg-red-50 dark:bg-red-900/20 dark:text-red-300 p-2 rounded flex items-start">
                       <AlertCircle size={14} className="mr-1.5 mt-0.5 shrink-0" />
                       <span className="break-all">{error}</span>
                   </div>
               )}
            </div>
        </div>

        <div className="flex flex-col items-end space-y-3 pl-4">
             <div className={`text-xs font-bold px-2.5 py-1 rounded-full flex items-center space-x-1.5 uppercase tracking-wider ${
                 status === 'CONNECTED' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                 status === 'CONNECTING' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' :
                 status === 'ERROR' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400'
             }`}>
                 {status === 'CONNECTING' && <Activity size={12} className="animate-spin" />}
                 <span>{status}</span>
             </div>

             <div className="flex items-center space-x-1">
                 <button
                    onClick={() => setShowCommand(!showCommand)}
                    className={`p-2 rounded-lg transition-colors ${showCommand ? 'bg-gray-200 dark:bg-gray-600 text-gray-800 dark:text-white' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}`}
                    title="Show Equivalent Command"
                 >
                     <Terminal size={18} />
                 </button>

                 {isConnected || isConnecting ? (
                     <button
                        onClick={onDisconnect}
                        className="p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors border border-transparent hover:border-red-100 dark:hover:border-red-900/30"
                        title="Disconnect"
                     >
                         <Square size={20} fill="currentColor" className="opacity-80" />
                     </button>
                 ) : (
                     <button
                        onClick={onConnect}
                        className="p-2 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors border border-transparent hover:border-green-100 dark:hover:border-green-900/30"
                        title="Connect"
                     >
                         <Play size={20} fill="currentColor" className="opacity-80" />
                     </button>
                 )}

                 {onDuplicate && (
                     <button
                        onClick={onDuplicate}
                        className="p-2 text-purple-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg transition-colors"
                        title="Duplicate Preset"
                     >
                         <Copy size={18} />
                     </button>
                 )}

                 {onEdit && (
                     <button
                        onClick={onEdit}
                        className="p-2 text-blue-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                        title="Edit Preset"
                     >
                         <Pencil size={18} />
                     </button>
                 )}

                 {onDelete && (
                     <button
                        onClick={onDelete}
                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors"
                        title="Delete Preset"
                     >
                         <Trash2 size={18} />
                     </button>
                 )}
             </div>
        </div>
      </div>

      {showCommand && (
        <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Equivalent Command</div>
                <button
                    onClick={copyCommand}
                    className="flex items-center space-x-1 p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
                    title={copied ? "Copied!" : "Copy command"}
                >
                    {copied ? (
                        <>
                            <Check size={14} />
                            <span className="text-xs">Copied</span>
                        </>
                    ) : (
                        <>
                            <Copy size={14} />
                            <span className="text-xs">Copy</span>
                        </>
                    )}
                </button>
            </div>
            <div className="bg-gray-900 text-gray-200 p-3 rounded-lg font-mono text-xs overflow-x-auto select-all">
                {generateCommand()}
            </div>
        </div>
      )}
    </div>
  );
};
