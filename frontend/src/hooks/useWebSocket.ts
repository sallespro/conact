import { useState, useEffect, useRef, useCallback } from 'react';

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

export function useWebSocket(wsUrl: string = 'ws://localhost:3000') {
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
  let reconnectDelay = 1000;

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
      };

      wsRef.current.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          addLog('info', `Received message: ${message.type}`, message);

          switch (message.type) {
            case 'welcome':
              addLog('success', `Server welcome: ${message.payload.message}`);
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
      addLog('info', `Attempting to reconnect in ${reconnectDelay}ms (attempt ${reconnectAttempts.current}/${maxReconnectAttempts})`);

      setTimeout(() => {
        connect();
      }, reconnectDelay);

      // Exponential backoff
      reconnectDelay *= 2;
    } else {
      addLog('error', 'Max reconnection attempts reached');
    }
  }, [connect, addLog]);

  const handleExecuteCommand = useCallback((request: { id: string; command: string; timeout?: number }) => {
    addLog('info', `Executing command ${request.id}: ${request.command}`);

    // Execute the command using the browser shell
    const startTime = Date.now();

    // This is where the browser shell execution happens
    // For now, we'll simulate it with eval, but in production this should be more secure
    try {
      const result = eval(request.command);
      const duration = Date.now() - startTime;

      const response: CommandResponse = {
        id: request.id,
        success: true,
        output: typeof result === 'string' ? result : JSON.stringify(result),
        exitCode: 0,
        duration
      };

      sendMessage('command_response', response);
      addLog('success', `Command ${request.id} completed in ${duration}ms`, response);

    } catch (error) {
      const duration = Date.now() - startTime;
      const response: CommandResponse = {
        id: request.id,
        success: false,
        error: error instanceof Error ? error.message : 'Command execution failed',
        exitCode: 1,
        duration
      };

      sendMessage('command_response', response);
      addLog('error', `Command ${request.id} failed`, response);
    }
  }, [addLog]);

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
      addLog('warning', `Cannot send message (not connected): ${type}`, message);
    }
  }, [addLog]);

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

  // Auto-connect on mount
  useEffect(() => {
    connect();

    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  return {
    isConnected,
    logs,
    pendingCommands: pendingCommands.size,
    sendMessage,
    ping,
    echo,
    broadcast,
    disconnect,
    clearLogs,
    reconnect: connect
  };
}