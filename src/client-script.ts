export const clientScript = `
(function() {
  'use strict';

  class WebSocketClient {
    constructor(wsUrl) {
      this.wsUrl = wsUrl;
      this.ws = null;
      this.reconnectAttempts = 0;
      this.maxReconnectAttempts = 5;
      this.reconnectDelay = 1000;
      this.isConnected = false;
      this.messageQueue = [];
      this.pendingCommands = new Map();

      this.connect();
    }

    connect() {
      try {
        console.log('Connecting to WebSocket server:', this.wsUrl);
        this.ws = new WebSocket(this.wsUrl);

        this.ws.onopen = () => {
          console.log('WebSocket connected successfully');
          this.isConnected = true;
          this.reconnectAttempts = 0;

          // Send queued messages
          while (this.messageQueue.length > 0) {
            const message = this.messageQueue.shift();
            this.send(message.type, message.payload);
          }
        };

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (error) {
            console.error('Failed to parse WebSocket message:', error);
          }
        };

        this.ws.onclose = () => {
          console.log('WebSocket disconnected');
          this.isConnected = false;
          this.attemptReconnect();
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.isConnected = false;
        };

      } catch (error) {
        console.error('Failed to create WebSocket connection:', error);
        this.attemptReconnect();
      }
    }

    attemptReconnect() {
      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts++;
        console.log(\`Attempting to reconnect in \${this.reconnectDelay}ms (attempt \${this.reconnectAttempts}/\${this.maxReconnectAttempts})\`);

        setTimeout(() => {
          this.connect();
        }, this.reconnectDelay);

        // Exponential backoff
        this.reconnectDelay *= 2;
      } else {
        console.error('Max reconnection attempts reached');
      }
    }

    send(type, payload = {}) {
      const message = {
        type,
        payload,
        timestamp: Date.now()
      };

      if (this.isConnected && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(message));
        console.log('Sent message:', message);
      } else {
        console.log('Queueing message (not connected):', message);
        this.messageQueue.push(message);
      }
    }

    handleMessage(message) {
      console.log('Received message:', message);

      switch (message.type) {
        case 'welcome':
          console.log('Server welcome:', message.payload.message);
          this.send('ping', { clientTime: Date.now() });
          break;

        case 'pong':
          const latency = Date.now() - message.payload.timestamp;
          console.log(\`Ping latency: \${latency}ms\`);
          break;

        case 'echo_response':
          console.log('Echo response:', message.payload);
          break;

        case 'broadcast_message':
          console.log('Broadcast message:', message.payload);
          break;

        case 'execute_command':
          this.executeCommand(message.payload);
          break;

        case 'error':
          console.error('Server error:', message.payload.error);
          break;

        default:
          console.log('Unknown message type:', message.type);
      }
    }

    // Public API for browser interaction
    ping() {
      this.send('ping', { clientTime: Date.now() });
    }

    echo(data) {
      this.send('echo', data);
    }

    broadcast(data) {
      this.send('broadcast', data);
    }

    disconnect() {
      if (this.ws) {
        this.ws.close();
      }
    }

    async executeCommand(request) {
      const { id, command, timeout = 30000 } = request;
      console.log(\`Executing command \${id}: \${command}\`);

      try {
        const startTime = Date.now();
        let result, output = '', error = '';

        // Check if we're in a browser with shell access (Chrome DevTools Protocol)
        if (window.chrome && window.chrome.devtools) {
          // In Chrome DevTools environment, we can use the DevTools Protocol
          result = await this.executeWithDevTools(command);
        } else {
          // For regular browsers, try to evaluate JavaScript commands
          result = await this.executeAsJavaScript(command);
        }

        const duration = Date.now() - startTime;

        const response = {
          id,
          success: result.success,
          output: result.output,
          error: result.error,
          exitCode: result.exitCode || (result.success ? 0 : 1),
          duration
        };

        this.send('command_response', response);
        console.log(\`Command \${id} completed in \${duration}ms\`, response);

      } catch (err) {
        const response = {
          id,
          success: false,
          error: err.message || 'Command execution failed',
          exitCode: 1,
          duration: Date.now() - startTime
        };

        this.send('command_response', response);
        console.error(\`Command \${id} failed:\`, response);
      }
    }

    async executeWithDevTools(command) {
      // This would be used if we have access to Chrome DevTools Protocol
      // For now, fallback to JavaScript evaluation
      return await this.executeAsJavaScript(command);
    }

    async executeAsJavaScript(command) {
      try {
        // Try to evaluate as JavaScript first
        const result = await this.safeEval(command);

        if (result.success) {
          return {
            success: true,
            output: typeof result.value === 'string' ? result.value : JSON.stringify(result.value),
            exitCode: 0
          };
        } else {
          return {
            success: false,
            error: result.error,
            exitCode: 1
          };
        }
      } catch (err) {
        return {
          success: false,
          error: err.message,
          exitCode: 1
        };
      }
    }

    safeEval(code) {
      return new Promise((resolve) => {
        try {
          // Create a safe evaluation context that wraps the code to capture return value
          const func = new Function('console', 'document', 'window', 'navigator', 'location',
            'try { return (' + code + '); } catch (e) { throw e; }'
          );

          // Capture console output
          const originalLog = console.log;
          const originalError = console.error;
          let output = '';
          let errorOutput = '';

          console.log = (...args) => {
            output += args.join(' ') + '\\n';
            originalLog.apply(console, args);
          };

          console.error = (...args) => {
            errorOutput += args.join(' ') + '\\n';
            originalError.apply(console, args);
          };

          // Execute the code
          const result = func(console, document, window, navigator, location);

          // Restore console
          console.log = originalLog;
          console.error = originalError;

          // Handle async results
          if (result && typeof result.then === 'function') {
            result.then(asyncResult => {
              let finalOutput = output.trim();
              if (asyncResult !== undefined) {
                const resultStr = typeof asyncResult === 'string' ? asyncResult : JSON.stringify(asyncResult);
                finalOutput = finalOutput ? finalOutput + '\\n' + resultStr : resultStr;
              }
              resolve({ success: true, value: finalOutput || 'undefined' });
            }).catch(err => {
              resolve({ success: false, error: err.message });
            });
          } else {
            let finalOutput = output.trim();
            if (result !== undefined) {
              const resultStr = typeof result === 'string' ? result : JSON.stringify(result);
              finalOutput = finalOutput ? finalOutput + '\\n' + resultStr : resultStr;
            } else {
              finalOutput = finalOutput || 'undefined';
            }
            resolve({ success: true, value: finalOutput });
          }

        } catch (err) {
          resolve({ success: false, error: err.message });
        }
      });
    }
  }

  // Initialize the WebSocket client
  const wsUrl = 'ws://localhost:3000';
  const wsClient = new WebSocketClient(wsUrl);

  // Expose to global scope for manual testing
  window.wsClient = wsClient;

  // Set up some automatic demo behavior
  setTimeout(() => {
    console.log('Sending demo ping...');
    wsClient.ping();
  }, 2000);

  setTimeout(() => {
    console.log('Sending demo echo...');
    wsClient.echo({ message: 'Hello from browser client!', timestamp: Date.now() });
  }, 4000);

  setTimeout(() => {
    console.log('Sending demo broadcast...');
    wsClient.broadcast({ type: 'demo', data: 'This is a broadcast message' });
  }, 6000);

  console.log('WebSocket client script loaded and initialized');
})();
`;

export function getClientScript(wsUrl: string = 'ws://localhost:3000'): string {
  return clientScript.replace('const wsUrl = \'ws://localhost:3000\';', `const wsUrl = '${wsUrl}';`);
}