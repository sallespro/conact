import { ConnectionStatus } from '@/components/ConnectionStatus'
import { CommandExecutor } from '@/components/CommandExecutor'
import { ControlPanel } from '@/components/ControlPanel'
import { LogViewer } from '@/components/LogViewer'
import { WebSocketProvider } from '@/contexts/WebSocketContext'

function App() {
  return (
    <WebSocketProvider>
      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="border-b">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold">🚀 Browser Shell Unified Server</h1>
                <p className="text-muted-foreground">
                  WebSocket-based JavaScript execution and MCP integration interface
                </p>
              </div>
              <div className="text-sm text-muted-foreground">
                Connected to ws://localhost:3000
              </div>
            </div>
          </div>
        </header>

        {/* Connection Status Bar */}
        <ConnectionStatus />

        {/* Main Content */}
        <main className="container mx-auto px-4 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column - Controls */}
            <div className="space-y-6">
              <CommandExecutor />
              <ControlPanel />
            </div>

            {/* Right Column - Logs */}
            <div className="space-y-6">
              <LogViewer />
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t mt-12">
          <div className="container mx-auto px-4 py-4 text-center text-sm text-muted-foreground">
            <p>
              Browser Shell Unified Server - WebSocket Connection Active |
              Ready for MCP JavaScript Execution
            </p>
          </div>
        </footer>
      </div>
    </WebSocketProvider>
  )
}

export default App