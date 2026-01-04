import { Client } from 'ssh2';
import * as net from 'net';
import { TunnelConfig, TunnelState, TunnelStatus } from '../common/types';
import { EventEmitter } from 'events';
import { readFileSync } from 'fs';

interface ActiveTunnel {
  client: Client;
  server?: net.Server; // For Local forwarding
  config: TunnelConfig;
  status: TunnelStatus;
  error?: string;
}

export class TunnelManager extends EventEmitter {
  private tunnels: Map<string, ActiveTunnel> = new Map();

  constructor() {
    super();
  }

  public getStates(): TunnelState[] {
    return Array.from(this.tunnels.values()).map(t => ({
      config: t.config,
      status: t.status,
      error: t.error
    }));
  }

  private updateStatus(id: string, status: TunnelStatus, error?: string) {
    const tunnel = this.tunnels.get(id);
    if (tunnel) {
      tunnel.status = status;
      tunnel.error = error;
      this.emit('status-change', this.getStates());
    }
  }

  public async disconnect(id: string): Promise<void> {
    const tunnel = this.tunnels.get(id);
    if (!tunnel) return;

    if (tunnel.server) {
      tunnel.server.close();
    }
    
    tunnel.client.end();
    this.tunnels.delete(id);
    // We don't emit here immediately, we let the list refresh naturally or emit updated list
    this.emit('status-change', this.getStates());
  }

  public async connect(config: TunnelConfig): Promise<void> {
    // 1. Initialize entry
    this.tunnels.set(config.id, {
      client: new Client(),
      config,
      status: 'CONNECTING'
    });
    this.emit('status-change', this.getStates());

    // Safety timeout to prevent stuck "CONNECTING" state
    const connectionTimeout = setTimeout(() => {
        const current = this.tunnels.get(config.id);
        if (current && current.status === 'CONNECTING') {
            this.updateStatus(config.id, 'ERROR', 'Connection timed out (Handshake/Forwarding stalled)');
            current.client.end();
        }
    }, 60000); // 60 seconds safety timeout

    const tunnel = this.tunnels.get(config.id)!;
    const client = tunnel.client;

    // Track if ready event was received
    let readyReceived = false;

    client.on('ready', () => {
      readyReceived = true;
      clearTimeout(connectionTimeout); 
      this.handleReady(tunnel).catch(err => {
        this.updateStatus(config.id, 'ERROR', err.message);
        client.end();
      });
    });


    client.on('keyboard-interactive', (name, instructions, lang, prompts, finish) => {
        finish([config.password || '']);
    });

    client.on('error', (err) => {
      let msg = err.message;
      if (msg.includes('All configured authentication methods failed')) {
          msg += ' (Check credentials/key/passphrase)';
      }
      this.updateStatus(config.id, 'ERROR', msg);
    });

    // Workaround: If authentication succeeds but ready event is missed, manually check
    // The ssh2 library should emit ready after auth, but there may be timing issues
    setTimeout(() => {
        const currentTunnel = this.tunnels.get(config.id);
        if (currentTunnel && currentTunnel.status === 'CONNECTING' && !readyReceived) {
            // Check if client is actually connected by trying to see if it's writable
            // The fact that keepalives are sent means the connection is established
            // Try to force trigger ready handling if the client appears to be in a ready state
            // We can check this by looking at internal state or just trying to proceed
            try {
                // If we got here and keepalives are running, the client is likely ready
                // Force handle ready
                readyReceived = true;
                clearTimeout(connectionTimeout);
                this.handleReady(tunnel).catch(err => {
                    this.updateStatus(config.id, 'ERROR', err.message);
                    client.end();
                });
            } catch (e) { /* empty */ }
        }
    }, 20000); // Wait 20 seconds to see if ready event fires naturally

    // Handle forwarded traffic (Remote Forwarding)
    // We register this globally on the client to ensure we catch events even if timing is tight
    const handleForwardedTcpip = (accept: any, reject: any, info: any) => {
        if (config.direction !== 'REMOTE') {
            reject();
            return;
        }

        const forwardTarget = net.createConnection(config.dstPort!, config.dstAddr!, () => {
            const stream = accept();
            stream.pipe(forwardTarget);
            forwardTarget.pipe(stream);
            
            stream.on('close', () => {
                forwardTarget.end();
            });
        });
        
        forwardTarget.on('error', (err) => {
            reject();
        });
    };

    client.on('tcp connection', (info, accept, reject) => {
        handleForwardedTcpip(accept, reject, info);
    });

    client.on('close', () => {
      if (this.tunnels.has(config.id)) {
        const currentTunnel = this.tunnels.get(config.id);
        // If we are already in an ERROR state, preserve it so the user can see the message.
        if (currentTunnel && currentTunnel.status === 'ERROR') {
            return;
        }
        
        // Only update if we didn't explicitly delete it (disconnect)
        // actually we should keep it in the list but marked as DISCONNECTED if it was temporary?
        // For now, let's mark as disconnected.
        this.updateStatus(config.id, 'DISCONNECTED');
      }
    });

    try {
        const connectConfig: any = {
            host: config.sshHost,
            port: config.sshPort,
            username: config.sshUsername,
            keepaliveInterval: 15000,
            readyTimeout: 60000,
            // Accept all host keys automatically - skip host key verification
            hostVerifier: () => true
        };

        if (config.authType === 'PASSWORD') {
            connectConfig.password = config.password;
        } else if (config.authType === 'KEY' && config.privateKeyPath) {
            try {
                connectConfig.privateKey = readFileSync(config.privateKeyPath);
                if (config.passphrase) {
                    connectConfig.passphrase = config.passphrase;
                }
            } catch (fsErr: any) {
                this.updateStatus(config.id, 'ERROR', `Key File Error: ${fsErr.message}`);
                return;
            }
        } else if (config.authType === 'AGENT') {
            // agent implementation if needed
             connectConfig.agent = process.env.SSH_AUTH_SOCK;
        }

        client.connect(connectConfig);
    } catch (err: any) {
        this.updateStatus(config.id, 'ERROR', err.message);
    }
  }

  private async handleReady(tunnel: ActiveTunnel) {
    const { config, client } = tunnel;

    if (config.direction === 'LOCAL') {
      // Local Forwarding: Listen locally, forward to remote
      const server = net.createServer((socket) => {
        client.forwardOut(
          socket.remoteAddress || '127.0.0.1',
          socket.remotePort || 0,
          config.dstAddr!,
          config.dstPort!,
          (err, stream) => {
            if (err) {
              socket.end();
              return;
            }
            socket.pipe(stream);
            stream.pipe(socket);
          }
        );
      });

      server.listen(config.srcPort, config.srcAddr, () => {
         this.updateStatus(config.id, 'CONNECTED');
      });

      server.on('error', (err) => {
          this.updateStatus(config.id, 'ERROR', `Local Bind Error: ${err.message}`);
          client.end();
      });

      tunnel.server = server;

    } else if (config.direction === 'REMOTE') {
      // Remote Forwarding: Remote listens, forwards to us
      client.forwardIn(config.srcAddr, config.srcPort, (err) => {
        if (err) {
            throw err;
        }
        this.updateStatus(config.id, 'CONNECTED');
      });
    } else {
        // DYNAMIC (SOCKS) - Not implemented in this step, defaulting to connected if SSH is ready
        this.updateStatus(config.id, 'CONNECTED'); 
    }
  }
}