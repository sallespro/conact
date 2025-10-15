import express from 'express';
import { createServer } from 'http';
import { WebSocket as WS } from 'ws';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
// @ts-ignore - Importing compiled JavaScript file
const { getClientScript } = require('../dist/client-script.js');

export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp?: number;
  id?: string;
}

export interface CommandRequest {
  id: string;
  command: string;
  timeout?: number;
}

export interface CommandResponse {
  id: string;
  success: boolean;
  output?: string;
  error?: string;
  exitCode?: number;
  duration?: number;
}

class UnifiedServer {
  private app: express.Application;
  private httpServer: any;
  private wsServer: any;
  private mcpServer!: Server;
  private clients: Set<WS> = new Set();
  private pendingCommands: Map<string, {
    resolve: (response: CommandResponse) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }> = new Map();

  private readonly port: number;
  private readonly wsPort: number;

  constructor() {
    this.port = parseInt(process.env.PORT || '3000');
    this.wsPort = this.port; // Use same port for WebSocket

    this.app = express();
    this.httpServer = createServer(this.app);

    this.setupExpress();
    this.setupWebSocket();
    this.setupMCPServer();
  }

  private setupExpress(): void {
    this.app.use(express.json());
    this.app.use(express.static('public'));
    this.app.use(express.static('dist/public'));

    // Main interface - serve React app if available, fallback to HTML
    this.app.get('/', (req, res) => {
      const fs = require('fs');
      const path = require('path');
      const indexPath = path.join(__dirname, '../dist/public/index.html');

      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        const port = this.port;
        const clientScript = getClientScript('ws://localhost:' + port).replace(/</g, '&lt;').replace(/>/g, '&gt;');

        res.send(
          '<!DOCTYPE html>' +
          '<html>' +
          '<head>' +
          '<title>Unified Browser Shell Server</title>' +
          '<style>' +
          'body { font-family: Arial, sans-serif; margin: 40px; }' +
          '.container { max-width: 1000px; margin: 0 auto; }' +
          '.status { padding: 15px; margin: 15px 0; border-radius: 8px; }' +
          '.success { background-color: #d4edda; color: #155724; border: 1px solid #c3e6cb; }' +
          '.info { background-color: #d1ecf1; color: #0c5460; border: 1px solid #bee5eb; }' +
          '.warning { background-color: #fff3cd; color: #856404; border: 1px solid #ffeaa7; }' +
          '.error { background-color: #f8d7da; color: #721c24; border: 1px solid #f5c6cb; }' +
          'pre { background-color: #f8f9fa; padding: 20px; border-radius: 8px; overflow-x: auto; font-size: 13px; border: 1px solid #e9ecef; }' +
          'button { padding: 12px 24px; margin: 8px; background-color: #007bff; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 14px; }' +
          'button:hover { background-color: #0056b3; }' +
          '.section { margin: 30px 0; padding: 20px; border: 1px solid #e9ecef; border-radius: 8px; }' +
          '.command-box { background-color: #f8f9fa; padding: 20px; border-radius: 8px; border-left: 5px solid #007bff; margin: 15px 0; }' +
          '.tabs { display: flex; border-bottom: 2px solid #e9ecef; margin-bottom: 20px; }' +
          '.tab { padding: 12px 20px; cursor: pointer; border: none; background: none; border-bottom: 3px solid transparent; }' +
          '.tab.active { border-bottom-color: #007bff; color: #007bff; font-weight: bold; }' +
          '.tab-content { display: none; }' +
          '.tab-content.active { display: block; }' +
          '.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }' +
          '@media (max-width: 768px) { .grid { grid-template-columns: 1fr; } }' +
          '</style>' +
          '</head>' +
          '<body>' +
          '<div class="container">' +
          '<h1>🚀 Unified Browser Shell Server</h1>' +
          '<div class="status info">' +
          '<strong>Server:</strong> Running on port ' + port + '<br>' +
          '<strong>WebSocket:</strong> ws://localhost:' + port + '<br>' +
          '<strong>Connected Browser Clients:</strong> <span id="clientCount">0</span><br>' +
          '<strong>MCP Mode:</strong> ✅ Always Enabled<br>' +
          '<strong>Server Mode:</strong> Full Web Server + WebSocket + MCP' +
          '</div>' +

          '<div class="tabs">' +
          '<button class="tab active" onclick="showTab(\'overview\')">📊 Overview</button>' +
          '<button class="tab" onclick="showTab(\'mcp\')">🤖 MCP Usage</button>' +
          '<button class="tab" onclick="showTab(\'testing\')">🧪 Testing</button>' +
          '<button class="tab" onclick="showTab(\'api\')">📡 API</button>' +
          '</div>' +

          '<div id="overview" class="tab-content active">' +
          '<div class="section">' +
          '<h2>🎯 Quick Start</h2>' +
          '<div class="grid">' +
          '<div>' +
          '<h3>Web Mode</h3>' +
          '<ol>' +
          '<li>Visit <code>http://localhost:' + port + '</code></li>' +
          '<li>Open browser console on any page</li>' +
          '<li>Inject the client script below</li>' +
          '<li>Test commands using <code>wsClient</code></li>' +
          '</ol>' +
          '</div>' +
          '<div>' +
          '<h3>MCP Mode</h3>' +
          '<ol>' +
          '<li>Start with: <code>MCP_MODE=true npm start</code></li>' +
          '<li>Connect to Claude Code or other MCP client</li>' +
          '<li>Use <code>execute</code> tool to run JavaScript</li>' +
          '<li>Monitor results through MCP interface</li>' +
          '</ol>' +
          '</div>' +
          '</div>' +
          '</div>' +

          '<div class="section">' +
          '<h2>📜 Browser Client Script</h2>' +
          '<p>Inject this script into any web page:</p>' +
          '<button onclick="copyScript()">📋 Copy Script</button>' +
          '<pre><code id="clientScript">' + clientScript + '</code></pre>' +
          '</div>' +
          '</div>' +

          '<div id="mcp" class="tab-content">' +
          '<div class="section">' +
          '<h2>🤖 MCP Tools Available</h2>' +

          '<div class="command-box">' +
          '<h3>execute</h3>' +
          '<p>Execute JavaScript code in connected browsers:</p>' +
          '<pre><code>{"command": "document.title", "timeout": 5000}</code></pre>' +
          '</div>' +

          '<div class="command-box">' +
          '<h3>status</h3>' +
          '<p>Check connection status:</p>' +
          '<pre><code>{}</code></pre>' +
          '</div>' +

          '<div class="command-box">' +
          '<h3>ping</h3>' +
          '<p>Test connectivity:</p>' +
          '<pre><code>{}</code></pre>' +
          '</div>' +

          '<div class="command-box">' +
          '<h3>Claude Code Integration</h3>' +
          '<p>Add to Claude Code settings:</p>' +
          '<pre><code> {' +
          '  "mcpServers": {' +
          '    "browser-shell": {' +
          '      "command": "node",' +
          '      "args": ["' + process.cwd() + '/dist/unified-server.js"],' +
          '      "description": "Execute JavaScript commands in connected browsers"' +
          '    }' +
          '  }' +
          '}' +
          '</code></pre>' +
          '</div>' +
          '</div>' +
          '</div>' +

          '<div id="testing" class="tab-content">' +
          '<div class="section">' +
          '<h2>🧪 Manual Testing</h2>' +
          '<p>Once the client script is injected, use these commands:</p>' +
          '<pre><code>// Test connection' +
          'wsClient.isConnected;' +
          '' +
          '// Execute JavaScript' +
          'wsClient.executeCommand(\'document.title\');' +
          '' +
          '// Test functionality' +
          'wsClient.ping();' +
          'wsClient.echo({ message: "Hello World!" });' +
          'wsClient.broadcast({ type: "test", data: "Manual test" });</code></pre>' +
          '</div>' +

          '<div class="section">' +
          '<h2>🔗 Test Scripts</h2>' +
          '<button onclick="runTest(\'websocket\')">Test WebSocket</button>' +
          '<button onclick="runTest(\'mcp\')">Test MCP</button>' +
          '<div id="testResults"></div>' +
          '</div>' +
          '</div>' +

          '<div id="api" class="tab-content">' +
          '<div class="section">' +
          '<h2>📡 API Endpoints</h2>' +
          '<ul>' +
          '<li><strong>GET /</strong> - Main interface (this page)</li>' +
          '<li><strong>GET /api/status</strong> - Server status and client count</li>' +
          '<li><strong>GET /api/script</strong> - Get client script for injection</li>' +
          '<li><strong>GET /health</strong> - Health check endpoint</li>' +
          '<li><strong>WebSocket:</strong> <code>ws://localhost:' + port + '</code></li>' +
          '</ul>' +
          '</div>' +
          '</div>' +

          '<button onclick="location.reload()">🔄 Refresh Status</button>' +
          '</div>' +

          '<script>' +
          'function showTab(tabName) {' +
          'document.querySelectorAll(\'.tab-content\').forEach(content => {' +
          'content.classList.remove(\'active\');' +
          '});' +
          'document.querySelectorAll(\'.tab\').forEach(tab => {' +
          'tab.classList.remove(\'active\');' +
          '});' +
          'document.getElementById(tabName).classList.add(\'active\');' +
          'event.target.classList.add(\'active\');' +
          '}' +

          'function copyScript() {' +
          'const script = document.getElementById(\'clientScript\').textContent;' +
          'navigator.clipboard.writeText(script).then(() => {' +
          'alert(\'Script copied to clipboard!\');' +
          '});' +
          '}' +

          'function runTest(type) {' +
          'const results = document.getElementById(\'testResults\');' +
          'results.innerHTML = \'<p>Running test...</p>\';' +

          'fetch(\'/api/test/\' + type)' +
          '.then(response => response.json())' +
          '.then(data => {' +
          'results.innerHTML = \'<pre>\' + JSON.stringify(data, null, 2) + \'</pre>\';' +
          '})' +
          '.catch(error => {' +
          'results.innerHTML = \'<p>Error: \' + error.message + \'</p>\';' +
          '});' +
          '}' +

          '// Update client count periodically' +
          'setInterval(() => {' +
          'fetch(\'/api/status\')' +
          '.then(response => response.json())' +
          '.then(data => {' +
          'document.getElementById(\'clientCount\').textContent = data.connectedClients;' +
          '})' +
          '.catch(err => console.error(\'Failed to fetch status:\', err));' +
          '}, 2000);' +
          '</script>' +
          '</body>' +
          '</html>'
        );
      }
    });

    // API Routes
    this.app.get('/api/status', (req, res) => {
      res.json({
        status: 'running',
        mode: 'full',
        port: this.port,
        wsPort: this.wsPort,
        connectedClients: this.clients.size,
        timestamp: new Date().toISOString()
      });
    });

    this.app.get('/api/script', (req, res) => {
      const wsUrl = req.query.wsUrl as string || `ws://localhost:${this.port}`;
      res.set('Content-Type', 'application/javascript');
      res.send(getClientScript(wsUrl));
    });

    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        mode: 'full',
        timestamp: new Date().toISOString(),
        websocketConnections: this.clients.size
      });
    });
  }

  private setupWebSocket(): void {
    this.wsServer = new (require('ws').Server)({ server: this.httpServer });

    this.wsServer.on('connection', (ws: WS, req: any) => {
      console.log(`WebSocket client connected from ${req.socket.remoteAddress}`);
      this.clients.add(ws);

      ws.on('message', (data: any) => {
        try {
          const message: WebSocketMessage = JSON.parse(data.toString());
          this.handleMessage(ws, message);
        } catch (error) {
          console.error('Failed to parse message:', error);
          this.sendError(ws, 'Invalid message format');
        }
      });

      ws.on('close', () => {
        console.log('WebSocket client disconnected');
        this.clients.delete(ws);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.clients.delete(ws);
      });

      this.sendToClient(ws, {
        type: 'welcome',
        payload: { message: 'Connected to unified server' },
        timestamp: Date.now()
      });
    });

    console.log(`WebSocket server initialized on port ${this.wsPort}`);
  }

  private setupMCPServer(): void {
    this.mcpServer = new Server(
      {
        name: 'browser-shell-unified',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupMCPTools();
  }

  private setupMCPTools(): void {
    this.mcpServer.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'execute',
            description: 'Execute JavaScript code in connected browsers through WebSocket',
            inputSchema: {
              type: 'object',
              properties: {
                command: {
                  type: 'string',
                  description: 'JavaScript code to execute in the browser',
                },
                timeout: {
                  type: 'number',
                  description: 'Command timeout in milliseconds (default: 30000)',
                  default: 30000,
                },
              },
              required: ['command'],
            },
          },
          {
            name: 'status',
            description: 'Check the status of browser connections',
            inputSchema: {
              type: 'object',
              properties: {},
            },
          },
          {
            name: 'ping',
            description: 'Send a ping to all connected browser clients',
            inputSchema: {
              type: 'object',
              properties: {},
            },
          },
        ],
      };
    });

    this.mcpServer.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'execute':
            return await this.handleExecute(args as unknown);

          case 'status':
            return await this.handleStatus();

          case 'ping':
            return await this.handlePing();

          default:
            throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
        }
      } catch (error) {
        if (error instanceof McpError) {
          throw error;
        }

        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        throw new McpError(ErrorCode.InternalError, `Tool execution failed: ${errorMessage}`);
      }
    });
  }

  private async handleExecute(args: unknown) {
    const { command, timeout = 30000 } = args as { command: string; timeout?: number };

    if (!command || typeof command !== 'string') {
      throw new McpError(ErrorCode.InvalidParams, 'Command parameter is required and must be a string');
    }

    console.log(`Executing command via MCP: ${command}`);

    try {
      const response = await this.executeCommand(command, timeout);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: response.success,
              output: response.output,
              error: response.error,
              exitCode: response.exitCode,
              duration: response.duration,
              commandId: response.id,
            }, null, 2),
          },
        ],
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: errorMessage,
              command,
            }, null, 2),
          },
        ],
      };
    }
  }

  private async handleStatus() {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            connectedClients: this.clients.size,
            status: this.clients.size > 0 ? 'Ready to execute commands' : 'No browser clients connected',
            mode: 'full',
            timestamp: new Date().toISOString(),
          }, null, 2),
        },
      ],
    };
  }

  private async handlePing() {
    this.broadcast({
      type: 'ping',
      payload: { timestamp: Date.now() },
      timestamp: Date.now()
    });

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            message: 'Ping sent to all connected browser clients',
            clientCount: this.clients.size,
            timestamp: new Date().toISOString(),
          }, null, 2),
        },
      ],
    };
  }

  private handleMessage(ws: WS, message: WebSocketMessage): void {
    console.log('Received message:', message);

    switch (message.type) {
      case 'ping':
        this.sendToClient(ws, {
          type: 'pong',
          payload: { timestamp: Date.now() },
          timestamp: Date.now()
        });
        break;

      case 'echo':
        this.sendToClient(ws, {
          type: 'echo_response',
          payload: message.payload,
          timestamp: Date.now()
        });
        break;

      case 'broadcast':
        this.broadcast({
          type: 'broadcast_message',
          payload: message.payload,
          timestamp: Date.now()
        }, ws);
        break;

      case 'execute_command':
        this.handleExecuteCommand(ws, message.payload as CommandRequest);
        break;

      case 'command_response':
        this.handleCommandResponse(message.payload as CommandResponse);
        break;

      default:
        this.sendError(ws, `Unknown message type: ${message.type}`);
    }
  }

  private handleExecuteCommand(ws: WS, request: CommandRequest): void {
    console.log(`Received execute command ${request.id}:`, request.command);

    const timeout = request.timeout || 30000;
    const timeoutHandle = setTimeout(() => {
      this.pendingCommands.delete(request.id);
      this.sendToClient(ws, {
        type: 'command_response',
        payload: {
          id: request.id,
          success: false,
          error: `Command timeout: ${request.command}`,
          exitCode: 1,
          duration: timeout
        },
        timestamp: Date.now()
      });
    }, timeout);

    this.pendingCommands.set(request.id, {
      resolve: (response) => {
        this.sendToClient(ws, {
          type: 'command_response',
          payload: response,
          timestamp: Date.now()
        });
      },
      reject: (error) => {
        this.sendToClient(ws, {
          type: 'command_response',
          payload: {
            id: request.id,
            success: false,
            error: error.message,
            exitCode: 1
          },
          timestamp: Date.now()
        });
      },
      timeout: timeoutHandle
    });

    const sent = this.sendCommandToBrowserClients(request, ws);
    if (!sent) {
      clearTimeout(timeoutHandle);
      this.pendingCommands.delete(request.id);
      this.sendToClient(ws, {
        type: 'command_response',
        payload: {
          id: request.id,
          success: false,
          error: 'No connected browser clients available',
          exitCode: 1
        },
        timestamp: Date.now()
      });
    }
  }

  private sendCommandToBrowserClients(request: CommandRequest, excludeWs?: WS): boolean {
    for (const client of this.clients) {
      if (client !== excludeWs && client.readyState === WS.OPEN) {
        this.sendToClient(client, {
          type: 'execute_command',
          payload: request,
          timestamp: Date.now()
        });
        console.log(`Sent command ${request.id} to browser:`, request.command);
        return true;
      }
    }
    return false;
  }

  private handleCommandResponse(response: CommandResponse): void {
    const pending = this.pendingCommands.get(response.id);
    if (pending) {
      clearTimeout(pending.timeout);
      this.pendingCommands.delete(response.id);
      pending.resolve(response);
      console.log(`Command ${response.id} completed:`, response);
    } else {
      console.warn(`Received response for unknown command: ${response.id}`);
    }
  }

  private sendToClient(ws: WS, message: WebSocketMessage): void {
    if (ws.readyState === WS.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  public broadcast(message: WebSocketMessage, excludeWs?: WS): void {
    const messageStr = JSON.stringify(message);

    this.clients.forEach(client => {
      if (client !== excludeWs && client.readyState === WS.OPEN) {
        client.send(messageStr);
      }
    });
  }

  public sendError(ws: WS, error: string): void {
    this.sendToClient(ws, {
      type: 'error',
      payload: { error },
      timestamp: Date.now()
    });
  }

  public executeCommand(command: string, timeout: number = 30000): Promise<CommandResponse> {
    return new Promise((resolve, reject) => {
      const id = `cmd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const request: CommandRequest = { id, command, timeout };

      const timeoutHandle = setTimeout(() => {
        this.pendingCommands.delete(id);
        reject(new Error(`Command timeout: ${command}`));
      }, timeout);

      this.pendingCommands.set(id, {
        resolve,
        reject,
        timeout: timeoutHandle
      });

      const sent = this.sendCommandToClient(request);
      if (!sent) {
        clearTimeout(timeoutHandle);
        this.pendingCommands.delete(id);
        reject(new Error('No connected browser clients available'));
      }
    });
  }

  private sendCommandToClient(request: CommandRequest): boolean {
    for (const client of this.clients) {
      if (client.readyState === WS.OPEN) {
        this.sendToClient(client, {
          type: 'execute_command',
          payload: request,
          timestamp: Date.now()
        });
        console.log(`Sent command ${request.id} to browser:`, request.command);
        return true;
      }
    }
    return false;
  }

  public getConnectedClients(): number {
    return this.clients.size;
  }

  public async start(): Promise<void> {
    // Check if we should run in MCP-only mode (stdio) or full server mode
    const isMcpMode = process.argv.includes('--stdio');

    // Always start HTTP and WebSocket server (needed for browser clients)
    await new Promise<void>((resolve) => {
      this.httpServer.listen(this.port, () => {
        console.log(`🚀 HTTP server running on http://localhost:${this.port}`);
        console.log(`📊 WebSocket server ready on port ${this.wsPort}`);
        console.log(`🤖 MCP server initialized and ready for stdio connection`);
        console.log(`📖 Visit http://localhost:${this.port} for interface`);
        resolve();
      });
    });

    // Setup graceful shutdown
    process.on('SIGINT', () => this.shutdown());
    process.on('SIGTERM', () => this.shutdown());

    if (isMcpMode) {
      // MCP mode - also start MCP server via stdio
      const transport = new StdioServerTransport();
      await this.mcpServer.connect(transport);
      console.error('🤖 Unified server running in unified mode (HTTP/WebSocket + MCP on stdio)');
    } else {
      // Full server mode - MCP server is ready for connections
      console.log('🤖 Unified server running in full mode (HTTP/WebSocket + MCP ready)');
    }
  }

  private shutdown(): void {
    console.log('\n🛑 Shutting down gracefully...');

    // Clear pending commands
    for (const [id, pending] of this.pendingCommands) {
      clearTimeout(pending.timeout);
      pending.reject(new Error('Server shutting down'));
    }
    this.pendingCommands.clear();

    // Close WebSocket server
    this.wsServer?.close();

    // Close HTTP server
    if (this.httpServer.listening) {
      this.httpServer.close(() => {
        console.log('✅ Server shutdown complete');
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  }

  public close(): void {
    this.shutdown();
  }
}

// Start server if this file is run directly
if (require.main === module) {
  const server = new UnifiedServer();
  server.start().catch((error) => {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  });
}

export { UnifiedServer };