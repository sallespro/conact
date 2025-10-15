import { useWebSocketContext } from '@/contexts/WebSocketContext'
import { Button } from './ui/button'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Input } from './ui/input'
import { MessageSquare, Radio, Send } from 'lucide-react'
import { useState } from 'react'

export function ControlPanel() {
  const [echoText, setEchoText] = useState('')
  const [broadcastMessage, setBroadcastMessage] = useState('')
  const { isConnected, ping, echo, broadcast } = useWebSocketContext()

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Radio className="h-5 w-5" />
          Control Panel
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Connection Status */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Connection Status:</span>
          <Badge variant={isConnected ? "default" : "destructive"}>
            {isConnected ? "Connected" : "Disconnected"}
          </Badge>
        </div>

        {/* Ping Test */}
        <div className="space-y-2">
          <span className="text-sm font-medium">Ping Test:</span>
          <Button
            variant="outline"
            onClick={ping}
            disabled={!isConnected}
            className="w-full"
          >
            Send Ping
          </Button>
        </div>

        {/* Echo Test */}
        <div className="space-y-2">
          <span className="text-sm font-medium">Echo Test:</span>
          <div className="flex gap-2">
            <Input
              placeholder="Type message to echo..."
              value={echoText}
              onChange={(e) => setEchoText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (echoText.trim() && isConnected) {
                    echo({ message: echoText, timestamp: Date.now() })
                    setEchoText('')
                  }
                }
              }}
              disabled={!isConnected}
            />
            <Button
              variant="outline"
              onClick={() => {
                if (echoText.trim() && isConnected) {
                  echo({ message: echoText, timestamp: Date.now() })
                  setEchoText('')
                }
              }}
              disabled={!echoText.trim() || !isConnected}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Broadcast Test */}
        <div className="space-y-2">
          <span className="text-sm font-medium">Broadcast Test:</span>
          <div className="flex gap-2">
            <Input
              placeholder="Broadcast message..."
              value={broadcastMessage}
              onChange={(e) => setBroadcastMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (broadcastMessage.trim() && isConnected) {
                    broadcast({ type: 'test', data: broadcastMessage })
                    setBroadcastMessage('')
                  }
                }
              }}
              disabled={!isConnected}
            />
            <Button
              variant="outline"
              onClick={() => {
                if (broadcastMessage.trim() && isConnected) {
                  broadcast({ type: 'test', data: broadcastMessage })
                  setBroadcastMessage('')
                }
              }}
              disabled={!broadcastMessage.trim() || !isConnected}
            >
              <MessageSquare className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Instructions */}
        <div className="text-xs text-muted-foreground space-y-1">
          <p>• Ping: Test connection latency</p>
          <p>• Echo: Send a message that will be echoed back</p>
          <p>• Broadcast: Send a message to all connected clients</p>
          <p>• All actions are logged in the Connection Logs panel</p>
        </div>
      </CardContent>
    </Card>
  )
}