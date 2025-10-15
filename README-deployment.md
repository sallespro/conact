# Coolify Deployment Guide

This guide explains how to deploy the Browser Shell Unified Server using Coolify.

## Prerequisites

- Docker Engine 24+ installed
- Coolify instance running
- Domain name configured (optional, for HTTPS)

## Quick Start with Coolify

### Option 1: Using Docker Compose (Recommended)

1. **Clone the repository:**
   ```bash
   git clone <your-repo-url>
   cd browser-shell-unified-server
   ```

2. **Set up environment variables:**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Deploy to Coolify:**
   - In your Coolify dashboard, create a new application
   - Choose "Docker Compose" as the deployment method
   - Upload or link your repository
   - Coolify will automatically detect and use the `docker-compose.yml` file

### Option 2: Using Dockerfile

1. **Set up environment variables:**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

2. **Deploy to Coolify:**
   - In Coolify, create a new application
   - Choose "Docker" as the deployment method
   - Set the build command to: `npm run build:all`
   - Set the start command to: `node dist/unified-server.js`
   - Coolify will use the provided `Dockerfile`

## Configuration

### Environment Variables

- `PORT`: Server port (default: 3000)
- `NODE_ENV`: Environment (production/development)
- `MCP_MODE`: Enable MCP mode (true/false)
- `DOMAIN`: Your domain name (for HTTPS routing)
- `CPU_LIMIT`: CPU limit in cores (default: 1.0)
- `MEMORY_LIMIT`: Memory limit in MB (default: 512)

### Health Check

The application includes a health check endpoint at `/health` that Coolify can use to monitor the service status.

### HTTPS/SSL

If you have a domain configured, Coolify can automatically provision SSL certificates using Let's Encrypt through Traefik.

## Accessing Your Application

Once deployed:

- **Web Interface**: `http://your-domain:3000` or `https://your-domain` (if SSL is configured)
- **WebSocket**: `ws://your-domain:3000` or `wss://your-domain` (if SSL is configured)
- **Health Check**: `http://your-domain:3000/health`

## Monitoring and Logs

- Monitor your application through the Coolify dashboard
- View real-time logs and metrics
- Set up alerts for health check failures
- Access historical logs and performance data

## Scaling

Coolify supports automatic scaling based on CPU usage. The configuration includes:

- **Min instances**: 1
- **Max instances**: 3
- **Target CPU**: 70%

Adjust these values in the `coolify.yaml` file as needed.

## Backup

The configuration includes automatic daily backups with 7-day retention. Backup includes:

- Application data
- Configuration files
- Log files (if volumes are configured)

## Troubleshooting

### Common Issues

1. **Build fails**: Ensure all dependencies are in `package.json`
2. **Port conflicts**: Make sure the specified port is available
3. **Health check fails**: Verify the `/health` endpoint is accessible
4. **WebSocket connection issues**: Check firewall and proxy settings

### Debug Commands

```bash
# Check container logs
docker logs <container-name>

# Test health endpoint
curl http://localhost:3000/health

# Test WebSocket connection
wscat -c ws://localhost:3000
```

## Security Considerations

- The application runs as a non-root user
- Resource limits are configured
- Health checks are enabled
- Consider enabling network policies for production

## Support

For Coolify-specific issues, refer to the [Coolify Documentation](https://coolify.io/docs).

For application-specific issues, check the application logs and GitHub issues.