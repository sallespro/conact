import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { useWebSocketContext } from '@/contexts/WebSocketContext'
import { Wifi, WifiOff, RefreshCw } from 'lucide-react'

export function ConnectionStatus() {
  const { isConnected, pendingCommands, reconnect } = useWebSocketContext()

  return (
    <div className="flex items-center gap-4 p-4 border-b">
      <div className="flex items-center gap-2">
        {isConnected ? (
          <>
            <Wifi className="h-4 w-4 text-green-500" />
            <Badge variant="default" className="bg-green-500">
              Connected
            </Badge>
          </>
        ) : (
          <>
            <WifiOff className="h-4 w-4 text-red-500" />
            <Badge variant="destructive">Disconnected</Badge>
          </>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">
          Pending Commands: {pendingCommands.size}
        </span>
      </div>

      <Button
        variant="outline"
        size="sm"
        onClick={reconnect}
        className="ml-auto"
      >
        <RefreshCw className="h-4 w-4 mr-2" />
        Reconnect
      </Button>
    </div>
  )
}