#!/usr/bin/env node

import WebSocket from 'ws';
import { spawn } from 'child_process';
const setTimeoutAsync = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const PORT = process.env.PORT || '3000';
const WS_URL = process.env.WS_URL || `ws://localhost:${PORT}`;
const HTTP_URL = process.env.HTTP_URL || `http://localhost:${PORT}`;

interface TestResult {
  success: boolean;
  message: string;
  details?: any;
}

class UnifiedTester {
  private ws: WebSocket | null = null;
  private results: TestResult[] = [];

  async runAllTests(): Promise<void> {
    console.log('🧪 Starting Unified Server Tests\n');

    try {
      // Test 1: HTTP Server
      await this.testHTTPServer();

      // Test 2: WebSocket Connection
      await this.testWebSocketConnection();

      // Test 3: WebSocket Communication
      await this.testWebSocketCommunication();

      // Test 4: Command Execution
      await this.testCommandExecution();

      // Test 5: MCP Mode
      await this.testMCPMode();

      // Print results
      this.printResults();

    } catch (error) {
      console.error('❌ Test suite failed:', error);
      process.exit(1);
    }
  }

  private async testHTTPServer(): Promise<void> {
    console.log('📡 Testing HTTP Server...');

    try {
      const response = await fetch(`${HTTP_URL}/api/status`);
      const data = await response.json();

      if (response.ok && (data as any).status === 'running') {
        this.addResult(true, 'HTTP Server', `Server running on port ${(data as any).port}`);
      } else {
        this.addResult(false, 'HTTP Server', 'Invalid response');
      }
    } catch (error) {
      this.addResult(false, 'HTTP Server', `Connection failed: ${error}`);
    }
  }

  private async testWebSocketConnection(): Promise<void> {
    console.log('🔌 Testing WebSocket Connection...');

    try {
      this.ws = new WebSocket(WS_URL);

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Connection timeout'));
        }, 5000);

        this.ws!.on('open', () => {
          clearTimeout(timeout);
          this.addResult(true, 'WebSocket Connection', `Connected to ${WS_URL}`);
          resolve();
        });

        this.ws!.on('error', (error) => {
          clearTimeout(timeout);
          reject(error);
        });
      });
    } catch (error) {
      this.addResult(false, 'WebSocket Connection', `Failed: ${error}`);
    }
  }

  private async testWebSocketCommunication(): Promise<void> {
    console.log('💬 Testing WebSocket Communication...');

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.addResult(false, 'WebSocket Communication', 'No active connection');
      return;
    }

    try {
      // Test ping
      const pongPromise = new Promise((resolve) => {
        const timeout = setTimeout(() => resolve('timeout'), 3000);

        const messageHandler = (data: Buffer) => {
          const message = JSON.parse(data.toString());
          if (message.type === 'pong') {
            clearTimeout(timeout);
            this.ws!.removeListener('message', messageHandler);
            resolve('success');
          }
        };

        this.ws!.on('message', messageHandler);
      });

      this.ws.send(JSON.stringify({ type: 'ping', payload: {} }));
      const result = await pongPromise;

      if (result === 'success') {
        this.addResult(true, 'WebSocket Communication', 'Ping/Pong successful');
      } else {
        this.addResult(false, 'WebSocket Communication', 'Ping timeout');
      }

    } catch (error) {
      this.addResult(false, 'WebSocket Communication', `Failed: ${error}`);
    }
  }

  private async testCommandExecution(): Promise<void> {
    console.log('⚡ Testing Command Execution...');

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.addResult(false, 'Command Execution', 'No active connection');
      return;
    }

    try {
      const commandId = `test_${Date.now()}`;
      const command = 'document.title';

      const responsePromise = new Promise((resolve) => {
        const timeout = setTimeout(() => resolve('timeout'), 5000);

        const messageHandler = (data: any) => {
          const message = JSON.parse(data.toString());
          if (message.type === 'command_response' && message.payload.id === commandId) {
            clearTimeout(timeout);
            this.ws!.removeListener('message', messageHandler);
            resolve(message.payload);
          }
        };

        this.ws!.on('message', messageHandler);
      });

      // Send command
      this.ws.send(JSON.stringify({
        type: 'execute_command',
        payload: {
          id: commandId,
          command: command,
          timeout: 5000
        }
      }));

      const result = await responsePromise;

      if (result !== 'timeout' && (result as any).success) {
        this.addResult(true, 'Command Execution', `Command executed: ${(result as any).output}`);
      } else {
        this.addResult(false, 'Command Execution', 'Command failed or timeout');
      }

    } catch (error) {
      this.addResult(false, 'Command Execution', `Failed: ${error}`);
    }
  }

  private async testMCPMode(): Promise<void> {
    console.log('🤖 Testing MCP Mode...');

    try {
      // Start MCP server in background
      const mcpServer = spawn('node', ['dist/unified-server.js'], {
        env: { ...process.env, MCP_MODE: 'true' },
        stdio: ['pipe', 'pipe', 'pipe']
      });

      // Wait a bit for server to start
      await setTimeoutAsync(2000);

      // Send a simple MCP request
      const mcpRequest = {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list'
      };

      mcpServer.stdin!.write(JSON.stringify(mcpRequest) + '\n');

      const response = await new Promise<string>((resolve) => {
        let data = '';
        const timeout = setTimeout(() => {
          resolve('timeout');
        }, 5000);

        mcpServer.stdout!.on('data', (chunk) => {
          data += chunk.toString();
          if (data.includes('\n')) {
            clearTimeout(timeout);
            resolve(data.trim());
          }
        });
      });

      mcpServer.kill();

      if (response !== 'timeout') {
        try {
          const parsed = JSON.parse(response);
          if (parsed.result && parsed.result.tools) {
            this.addResult(true, 'MCP Mode', `MCP server responded with ${parsed.result.tools.length} tools`);
          } else {
            this.addResult(false, 'MCP Mode', 'Invalid MCP response');
          }
        } catch {
          this.addResult(false, 'MCP Mode', 'Invalid JSON response');
        }
      } else {
        this.addResult(false, 'MCP Mode', 'MCP server timeout');
      }

    } catch (error) {
      this.addResult(false, 'MCP Mode', `Failed: ${error}`);
    }
  }

  private addResult(success: boolean, test: string, message: string): void {
    this.results.push({ success, message, details: test });
  }

  private printResults(): void {
    console.log('\n📊 Test Results:');
    console.log('='.repeat(50));

    let passed = 0;
    let failed = 0;

    this.results.forEach(result => {
      const status = result.success ? '✅ PASS' : '❌ FAIL';
      console.log(`${status} ${result.details}: ${result.message}`);

      if (result.success) {
        passed++;
      } else {
        failed++;
      }
    });

    console.log('='.repeat(50));
    console.log(`📈 Total: ${this.results.length} | ✅ Passed: ${passed} | ❌ Failed: ${failed}`);

    if (failed > 0) {
      console.log('\n❌ Some tests failed!');
      process.exit(1);
    } else {
      console.log('\n✅ All tests passed!');
    }
  }

  cleanup(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }
  }
}

// Main execution
async function main() {
  const tester = new UnifiedTester();

  process.on('SIGINT', () => {
    tester.cleanup();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    tester.cleanup();
    process.exit(0);
  });

  try {
    await tester.runAllTests();
  } catch (error) {
    console.error('❌ Test execution failed:', error);
    process.exit(1);
  } finally {
    tester.cleanup();
  }
}

if (require.main === module) {
  main();
}

export { UnifiedTester };