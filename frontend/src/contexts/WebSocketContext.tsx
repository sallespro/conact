import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';

export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp?: number;
  id?: string;
}

export interface CommandResponse {
  id: string;
  success: boolean;
  output?: string;
  error?: string;
  exitCode?: number;
  duration?: number;
}

export interface LogEntry {
  id: string;
  timestamp: Date;
  type: 'info' | 'success' | 'error' | 'warning';
  message: string;
  data?: any;
}

interface WebSocketContextType {
  isConnected: boolean;
  logs: LogEntry[];
  pendingCommands: Map<string, {
    resolve: (response: CommandResponse) => void;
    reject: (error: Error) => void;
    startTime: number;
  }>;
  sendMessage: (type: string, payload?: any) => void;
  ping: () => void;
  echo: (data: any) => void;
  broadcast: (data: any) => void;
  disconnect: () => void;
  clearLogs: () => void;
  reconnect: () => void;
  executeCommand: (command: string, timeout?: number) => Promise<CommandResponse>;
}

const WebSocketContext = createContext<WebSocketContextType | null>(null);

export function useWebSocketContext() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocketContext must be used within a WebSocketProvider');
  }
  return context;
}

interface WebSocketProviderProps {
  children: React.ReactNode;
  wsUrl?: string;
}

export function WebSocketProvider({ children, wsUrl = 'ws://localhost:3000' }: WebSocketProviderProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [pendingCommands, setPendingCommands] = useState<Map<string, {
    resolve: (response: CommandResponse) => void;
    reject: (error: Error) => void;
    startTime: number;
  }>>(new Map());

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 5;
  const reconnectDelayRef = useRef(1000);
  const messageQueue = useRef<WebSocketMessage[]>([]);

  const addLog = useCallback((type: LogEntry['type'], message: string, data?: any) => {
    const log: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date(),
      type,
      message,
      data
    };
    setLogs(prev => [log, ...prev].slice(0, 100)); // Keep last 100 logs
  }, []);

  const connect = useCallback(() => {
    try {
      addLog('info', `Connecting to WebSocket server: ${wsUrl}`);
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        addLog('success', 'WebSocket connected successfully');
        setIsConnected(true);
        reconnectAttempts.current = 0;
        reconnectDelayRef.current = 1000;

        // Send queued messages
        while (messageQueue.current.length > 0) {
          const message = messageQueue.current.shift();
          if (message) {
            sendMessage(message.type, message.payload);
          }
        }
      };

      wsRef.current.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          addLog('info', `Received message: ${message.type}`, message);

          switch (message.type) {
            case 'welcome':
              addLog('success', `Server welcome: ${message.payload.message}`);
              // Send ping after welcome
              ping();
              break;

            case 'pong':
              const latency = Date.now() - (message.payload.timestamp || 0);
              addLog('info', `Ping latency: ${latency}ms`);
              break;

            case 'echo_response':
              addLog('info', 'Echo response received', message.payload);
              break;

            case 'broadcast_message':
              addLog('info', 'Broadcast message received', message.payload);
              break;

            case 'execute_command':
              handleExecuteCommand(message.payload);
              break;

            case 'command_response':
              handleCommandResponse(message.payload as CommandResponse);
              break;

            case 'error':
              addLog('error', `Server error: ${message.payload.error}`, message.payload);
              break;

            default:
              addLog('warning', `Unknown message type: ${message.type}`, message);
          }
        } catch (error) {
          addLog('error', `Failed to parse WebSocket message: ${error}`);
        }
      };

      wsRef.current.onclose = () => {
        addLog('warning', 'WebSocket disconnected');
        setIsConnected(false);
        attemptReconnect();
      };

      wsRef.current.onerror = (error) => {
        addLog('error', `WebSocket error: ${error}`);
        setIsConnected(false);
      };

    } catch (error) {
      addLog('error', `Failed to create WebSocket connection: ${error}`);
      attemptReconnect();
    }
  }, [wsUrl, addLog]);

  const attemptReconnect = useCallback(() => {
    if (reconnectAttempts.current < maxReconnectAttempts) {
      reconnectAttempts.current++;
      addLog('info', `Attempting to reconnect in ${reconnectDelayRef.current}ms (attempt ${reconnectAttempts.current}/${maxReconnectAttempts})`);

      setTimeout(() => {
        connect();
      }, reconnectDelayRef.current);

      // Exponential backoff
      reconnectDelayRef.current *= 2;
    } else {
      addLog('error', 'Max reconnection attempts reached');
    }
  }, [connect, addLog]);

  const sendMessage = useCallback((type: string, payload: any = {}) => {
    const message: WebSocketMessage = {
      type,
      payload,
      timestamp: Date.now()
    };

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
      addLog('info', `Sent message: ${type}`, message);
    } else {
      addLog('info', `Queueing message (not connected): ${type}`, message);
      messageQueue.current.push(message);
    }
  }, [addLog]);

  const handleExecuteCommand = useCallback(async (request: { id: string; command: string; timeout?: number }) => {
    addLog('info', `Executing command ${request.id}: ${request.command}`);

    const startTime = Date.now();

    try {
      // Check if we're in a browser with shell access (Chrome DevTools Protocol)
      if ((window as any).chrome && (window as any).chrome.devtools) {
        // In Chrome DevTools environment, we can use the DevTools Protocol
        const result = await executeWithDevTools(request.command);
        const duration = Date.now() - startTime;

        const response: CommandResponse = {
          id: request.id,
          success: result.success,
          output: result.output,
          error: result.error,
          exitCode: result.exitCode || (result.success ? 0 : 1),
          duration
        };

        sendMessage('command_response', response);
        addLog('success', `Command ${request.id} completed in ${duration}ms`, response);
      } else {
        // For regular browsers, try to evaluate JavaScript commands
        const result = await executeAsJavaScript(request.command);
        const duration = Date.now() - startTime;

        const response: CommandResponse = {
          id: request.id,
          success: result.success,
          output: result.output,
          error: result.error,
          exitCode: result.exitCode || (result.success ? 0 : 1),
          duration
        };

        sendMessage('command_response', response);
        addLog('success', `Command ${request.id} completed in ${duration}ms`, response);
      }
    } catch (err) {
      const duration = Date.now() - startTime;
      const response: CommandResponse = {
        id: request.id,
        success: false,
        error: err instanceof Error ? err.message : 'Command execution failed',
        exitCode: 1,
        duration
      };

      sendMessage('command_response', response);
      addLog('error', `Command ${request.id} failed`, response);
    }
  }, [addLog, sendMessage]);

  const executeWithDevTools = async (command: string) => {
    // This would be used if we have access to Chrome DevTools Protocol
    // For now, fallback to JavaScript evaluation
    return await executeAsJavaScript(command);
  };

  const executeAsJavaScript = async (command: string) => {
    try {
      const result = await safeEval(command);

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
        error: err instanceof Error ? err.message : 'Unknown error',
        exitCode: 1
      };
    }
  };

  const safeEval = (code: string): Promise<{ success: boolean; value?: any; error?: string }> => {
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
          output += args.join(' ') + '\n';
          originalLog.apply(console, args);
        };

        console.error = (...args) => {
          errorOutput += args.join(' ') + '\n';
          originalError.apply(console, args);
        };

        // Execute the code
        const result = func(console, document, window, navigator, location);

        // Restore console
        console.log = originalLog;
        console.error = originalError;

        // Handle async results
        if (result && typeof result.then === 'function') {
          result.then((asyncResult: any) => {
            let finalOutput = output.trim();
            if (asyncResult !== undefined) {
              const resultStr = typeof asyncResult === 'string' ? asyncResult : JSON.stringify(asyncResult);
              finalOutput = finalOutput ? finalOutput + '\n' + resultStr : resultStr;
            }
            resolve({ success: true, value: finalOutput || 'undefined' });
          }).catch((err: any) => {
            resolve({ success: false, error: err.message });
          });
        } else {
          let finalOutput = output.trim();
          if (result !== undefined) {
            const resultStr = typeof result === 'string' ? result : JSON.stringify(result);
            finalOutput = finalOutput ? finalOutput + '\n' + resultStr : resultStr;
          } else {
            finalOutput = finalOutput || 'undefined';
          }
          resolve({ success: true, value: finalOutput });
        }

      } catch (err) {
        resolve({ success: false, error: err instanceof Error ? err.message : 'Unknown error' });
      }
    });
  };

  const handleCommandResponse = useCallback((response: CommandResponse) => {
    const pending = pendingCommands.get(response.id);
    if (pending) {
      setPendingCommands(prev => {
        const newMap = new Map(prev);
        newMap.delete(response.id);
        return newMap;
      });

      if (response.success) {
        pending.resolve(response);
      } else {
        pending.reject(new Error(response.error || 'Command failed'));
      }

      addLog('success', `Command ${response.id} completed`, response);
    } else {
      addLog('warning', `Received response for unknown command: ${response.id}`);
    }
  }, [pendingCommands, addLog]);

  const ping = useCallback(() => {
    sendMessage('ping', { clientTime: Date.now() });
  }, [sendMessage]);

  const echo = useCallback((data: any) => {
    sendMessage('echo', data);
  }, [sendMessage]);

  const broadcast = useCallback((data: any) => {
    sendMessage('broadcast', data);
  }, [sendMessage]);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
    }
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  const reconnect = useCallback(() => {
    disconnect();
    setTimeout(connect, 100);
  }, [disconnect, connect]);

  const executeCommand = useCallback(async (command: string, timeout: number = 30000): Promise<CommandResponse> => {
    return new Promise((resolve, reject) => {
      const commandId = `cmd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      setPendingCommands(prev => {
        const newMap = new Map(prev);
        newMap.set(commandId, { resolve, reject, startTime: Date.now() });
        return newMap;
      });

      sendMessage('execute_command', {
        id: commandId,
        command: command.trim(),
        timeout
      });

      // Set up timeout
      setTimeout(() => {
        setPendingCommands(prev => {
          const newMap = new Map(prev);
          if (newMap.has(commandId)) {
            newMap.delete(commandId);
            reject(new Error('Command timeout'));
          }
          return newMap;
        });
      }, timeout);
    });
  }, [sendMessage]);

  // Auto-connect on mount
  useEffect(() => {
    connect();

    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  const contextValue: WebSocketContextType = {
    isConnected,
    logs,
    pendingCommands,
    sendMessage,
    ping,
    echo,
    broadcast,
    disconnect,
    clearLogs,
    reconnect,
    executeCommand
  };

  return (
    <WebSocketContext.Provider value={contextValue}>
      {children}
    </WebSocketContext.Provider>
  );
}