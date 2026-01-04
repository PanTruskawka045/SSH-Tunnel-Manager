# SSH Tunnel Manager

<div align="center">

![SSH Tunnel Manager](./src/assets/icon.svg)

*A powerful desktop application for managing SSH tunnels*

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Electron](https://img.shields.io/badge/Electron-39.2.7-blue.svg)](https://electronjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-blue.svg)](https://www.typescriptlang.org/)
[![Build and Deploy](https://github.com/PanTruskawka045/SSH-Tunnel-Manager/actions/workflows/release.yml/badge.svg?branch=master)](https://github.com/PanTruskawka045/SSH-Tunnel-Manager/actions/workflows/release.yml)
</div>

## 📖 Overview

SSH Tunnel Manager is a cross-platform desktop application built with Electron, React, and TypeScript. It provides an intuitive interface for creating and managing SSH tunnels with support for local, remote, and dynamic port forwarding.

## ✨ Features

- **Multiple Tunnel Types**: Local, Remote, and Dynamic (SOCKS proxy) tunnels
- **Profile Management**: Save and load tunnel configurations
- **Real-time Monitoring**: Live status updates and connection monitoring
- **Multiple Authentication**: Password, Private Key, and SSH Agent support
- **Modern UI**: Clean interface built with React and Tailwind CSS
- **Cross-platform**: Windows, macOS, and Linux support

## 🚀 Getting Started

### Prerequisites
- Node.js (v18.0.0 or higher)
- npm (v8.0.0 or higher)

### Installation

Download installer from [Releases](https://github.com/PanTruskawka045/SSH-Tunnel-Manager/releases), and run it, or build from source:

```bash
# Clone and install
git clone https://github.com/PanTruskawka045/SSH-Tunnel-Manager.git
cd ssh-tunnel-manager
npm install

# Start development
npm start

# Build for production
npm run package
npm run make
```

## 📱 Screenshots

### Main Interface
![Strona główna](readme/main-page.png)

### Private Keys
![private-keys.png](readme/private-keys.png)

### Add New Tunnel
![Strona tunelu](readme/tunnel-page.png)

## 🎯 Usage

### Creating a Tunnel

0. If you want to use private key authentication, you can add your private key in the **"Private Keys"** tab.
1. Click **"Add New Tunnel"**
2. Configure SSH connection (host, port, username, auth method)
3. Select tunnel type (Local/Remote/Dynamic)
4. Set source and destination ports
5. Save as profile (optional)

### Authentication Methods

- **Password**: Username/password authentication
- **Private Key**: OpenSSH and PuTTY key formats
- **SSH Agent**: Use system SSH agent

## 🛠️ Tech Stack

- **Frontend**: React + TypeScript + Tailwind CSS
- **Backend**: Electron + Node.js
- **SSH**: ssh2 library
- **Storage**: electron-store
- **Build**: Electron Forge + Webpack

## 🚨 Troubleshooting

**Connection Issues:**
- Verify SSH server accessibility
- Check firewall settings
- Validate credentials

**Port Conflicts:**
- Use different source port
- Stop conflicting services

**Debug Mode:**
```bash
npm start -- --debug
```

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

---

<div align="center">

**Made with ❤️ by PanTruskawka045**

</div>