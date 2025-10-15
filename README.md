# Unified Browser Shell Server

A single, unified server that provides both WebSocket browser automation and MCP (Model Context Protocol) integration. This server combines HTTP, WebSocket, and MCP functionality into one comprehensive solution for browser automation and control.

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server (Web + WebSocket mode)
npm run dev

# Or build and run production
npm run build
npm start
```

The server will start:
- HTTP server: `http://localhost:3000` (Web interface)
- WebSocket server: `ws://localhost:3001` (Browser connections)

## 🎯 Usage Modes

### Web Mode (Default)
```bash
npm run dev
# or
npm start
```
- Full HTTP server with web interface
- WebSocket server for browser connections
- Web-based management and testing interface

### MCP Mode (Claude Code Integration)
```bash
MCP_MODE=true npm start
# or
npm run mcp
```
- MCP server only (no HTTP interface)
- Works with Claude Code and other MCP clients
- WebSocket server still available for browser connections

## 📋 Features

- **🌐 Unified Architecture** - Single server for all functionality
- **🔌 WebSocket Server** - Real-time browser communication
- **🤖 MCP Integration** - Native MCP protocol support
- **📱 Web Interface** - Modern, responsive management UI
- **⚡ Command Execution** - JavaScript execution in browsers
- **📊 Real-time Monitoring** - Live status and client tracking
- **🔧 Flexible Configuration** - Environment-based configuration

## 🌐 Server Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Main management interface |
| `/api/status` | GET | Server status and client count |
| `/api/script` | GET | Get client script for injection |
| `/health` | GET | Health check endpoint |
| `ws://localhost:3001` | WebSocket | Browser client connections |

## 🤖 MCP Tools Available

When running in MCP mode, these tools are available:

### execute
Execute JavaScript code in connected browsers:
```json
{
  "command": "document.title",
  "timeout": 5000
}
```

### status
Check browser connection status:
```json
{}
```

### ping
Test connectivity to all connected browsers:
```json
{}
```

## 🔧 Claude Code Integration

### Direct Integration

Add this unified server to Claude Code:

1. **Build the server:**
   ```bash
   npm run build
   ```

2. **Add to Claude Code settings** (`~/.config/claude-code/settings.json`):
   ```json
   {
     "mcpServers": {
       "browser-shell": {
         "command": "node",
         "args": ["/path/to/your/project/dist/unified-server.js"],
         "description": "Execute JavaScript commands in connected browsers"
       }
     }
   }
   ```

3. **Start using:** The server will automatically detect MCP mode when run through Claude Code

### Available Claude Code Tools

- **`execute`** - Run JavaScript in connected browsers
- **`status`** - Check browser connection status
- **`ping`** - Test connectivity

### Example Claude Code Usage

```
User: What's the current page title?
Claude: [Uses execute tool to run document.title]

User: Change the background to light blue
Claude: [Uses execute tool to manipulate DOM]

User: Get all links on the page
Claude: [Uses execute tool to extract links]
```

## 🧪 Testing

### Run All Tests
```bash
npm test
```

### Individual Tests
```bash
npm run build
node dist/test-unified.js  # Comprehensive test suite
```

### Test Scenarios
- HTTP server connectivity
- WebSocket connection and communication
- Command execution in browsers
- MCP mode functionality
- Integration testing

## 📁 Project Structure

```
src/
├── unified-server.ts      # Main unified server implementation
├── client-script.ts       # Browser client injection script
├── test-unified.ts        # Comprehensive test suite
dist/                      # Compiled JavaScript output
```

## 🎮 Browser Client Script

### Automatic Injection
Visit `http://localhost:3000` and copy the client script from the interface.

### Manual Usage
```javascript
// Test connection
wsClient.isConnected;

// Execute JavaScript
wsClient.executeCommand('document.title');

// Test functionality
wsClient.ping();
wsClient.echo({ message: "Hello World!" });
wsClient.broadcast({ type: "test", data: "Manual test" });
```

## 🔄 Complete Workflow

### 1. Start the Server
```bash
# Web mode
npm run dev

# MCP mode
MCP_MODE=true npm start
```

### 2. Connect Browsers
- Navigate to any web page
- Open browser console
- Inject the client script from `http://localhost:3000/api/script`
- Browser will automatically connect to WebSocket server

### 3. Use the Interface
- **Web Interface:** Visit `http://localhost:3000` for management UI
- **MCP Interface:** Use through Claude Code or other MCP clients
- **API:** Direct HTTP/WebSocket communication

### 4. Execute Commands
```javascript
// Through web interface
// Through MCP tools
// Direct WebSocket messages
// Browser console (wsClient object)
```

## 🛠 Development

```bash
# Development mode with hot reload
npm run dev

# Build for production
npm run build

# Start production server
npm start

# MCP server mode
npm run mcp

# MCP development mode
npm run mcp:dev

# Run tests
npm test

# Clean build artifacts
npm run clean
```

## 📝 Configuration

Environment variables:
- `PORT` - HTTP server port (default: 3000)
- `WS_PORT` - WebSocket server port (default: 3001)
- `MCP_MODE` - Enable MCP mode (default: false)

## 📊 Monitoring

- **Server Status:** Visit `http://localhost:3000`
- **API Status:** `GET http://localhost:3000/api/status`
- **Health Check:** `GET http://localhost:3000/health`
- **Real-time Updates:** Live client count and status in web interface

## 🔌 WebSocket Message Types

### Client → Server
- `ping` - Ping server for latency test
- `echo` - Echo message back
- `broadcast` - Broadcast message to all clients
- `execute_command` - Execute JavaScript command
- `command_response` - Response to executed command

### Server → Client
- `welcome` - Connection welcome message
- `pong` - Response to ping
- `echo_response` - Echo response
- `broadcast_message` - Broadcasted message
- `execute_command` - Command to execute
- `error` - Error message

## 🎯 Architecture

### Unified Design
The server uses a single `UnifiedServer` class that handles:
- HTTP server with Express
- WebSocket server for browser communication
- MCP server for protocol integration
- Command queuing and execution
- Client management

### Mode Switching
- **Web Mode:** Full HTTP + WebSocket functionality
- **MCP Mode:** MCP protocol + WebSocket (no HTTP interface)
- **Automatic detection** based on environment and context

## 🔒 Security Considerations

- Execute only trusted JavaScript code
- Use in controlled environments
- Network access restrictions may apply
- Browser same-origin policies apply

## 🤖 Browser Support

- Modern browsers with WebSocket support
- Chrome/Chromium (recommended for MCP integration)
- Firefox, Safari, Edge (basic functionality)
- Mobile browsers (limited functionality)

## 📈 Performance

- Lightweight WebSocket communication
- Efficient command queuing
- Minimal overhead for browser connections
- Scalable client management

## 🆘 Troubleshooting

### Common Issues

1. **Port conflicts:** Change `PORT` or `WS_PORT` environment variables
2. **WebSocket connection failed:** Check firewall and network settings
3. **MCP mode not working:** Ensure `MCP_MODE=true` is set
4. **Commands not executing:** Verify browser client script is loaded

### Debug Mode
```bash
# Enable verbose logging
DEBUG=true npm run dev

# Test individual components
npm run test:ws  # WebSocket tests
npm run test:mcp # MCP tests
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## 📄 License

ISC License - see LICENSE file for details.

## 🔗 Related Projects

- [Model Context Protocol](https://modelcontextprotocol.io/)
- [Claude Code](https://claude.ai/code)
- [WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
- [Express.js](https://expressjs.com/)

---

**🚀 Unified Browser Shell Server** - One server to rule them all! Web interface, WebSocket communication, and MCP integration in a single, cohesive solution.