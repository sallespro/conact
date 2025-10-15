import { useState } from 'react'
import { useWebSocketContext } from '@/contexts/WebSocketContext'
import { Button } from './ui/button'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Textarea } from './ui/textarea'
import { Badge } from './ui/badge'
import { Play, Code } from 'lucide-react'

export function CommandExecutor() {
  const [command, setCommand] = useState('')
  const [isExecuting, setIsExecuting] = useState(false)
  const { isConnected, executeCommand } = useWebSocketContext()

  const handleExecute = async () => {
    if (!command.trim() || !isConnected || isExecuting) return

    setIsExecuting(true)

    try {
      // Execute the command using the WebSocket context
      const response = await executeCommand(command.trim(), 30000)
      console.log('Command response:', response)
    } catch (error) {
      console.error('Command execution failed:', error)
    }

    setIsExecuting(false)
  }

  const handleQuickCommand = async (cmd: string) => {
    setCommand(cmd)
    if (isConnected && !isExecuting) {
      setIsExecuting(true)
      try {
        const response = await executeCommand(cmd, 30000)
        console.log('Quick command response:', response)
      } catch (error) {
        console.error('Quick command failed:', error)
      }
      setIsExecuting(false)
    }
  }

  const quickCommands = [
    { label: 'Get Page Title', command: 'document.title' },
    { label: 'Get URL', command: 'window.location.href' },
    { label: 'Page Height', command: 'document.body.scrollHeight' },
    { label: 'User Agent', command: 'navigator.userAgent' },
    { label: 'Math Test', command: '2 + 2 * 2' },
    { label: 'Current Time', command: 'new Date().toISOString()' }
  ]

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Code className="h-5 w-5" />
          Command Executor
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Quick Commands:</label>
          <div className="flex flex-wrap gap-2">
            {quickCommands.map((cmd, index) => (
              <Button
                key={index}
                variant="outline"
                size="sm"
                onClick={() => handleQuickCommand(cmd.command)}
                disabled={!isConnected || isExecuting}
                className="text-xs"
              >
                {cmd.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="command-input" className="text-sm font-medium">
            JavaScript Command:
          </label>
          <Textarea
            id="command-input"
            placeholder="Enter JavaScript code to execute..."
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault()
                handleExecute()
              }
            }}
            className="font-mono text-sm"
            rows={4}
            disabled={!isConnected}
          />
        </div>

        <div className="flex items-center justify-between">
          <Badge variant={isConnected ? "default" : "destructive"}>
            {isConnected ? "Connected" : "Disconnected"}
          </Badge>

          <Button
            onClick={handleExecute}
            disabled={!command.trim() || !isConnected || isExecuting}
            className="min-w-24"
          >
            {isExecuting ? (
              <>
                <div className="animate-spin h-4 w-4 mr-2 border-2 border-current border-t-transparent rounded-full" />
                Executing...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-2" />
                Execute
              </>
            )}
          </Button>
        </div>

        <div className="text-xs text-muted-foreground">
          Press Cmd/Ctrl + Enter to execute. Commands are executed in the browser context and results are logged.
        </div>
      </CardContent>
    </Card>
  )
}