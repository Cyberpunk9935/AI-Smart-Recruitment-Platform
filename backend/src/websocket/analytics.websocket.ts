import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import analyticsService from '@services/analytics.service';

interface AnalyticsSubscription {
  userId: string;
  metrics: string[]; // e.g., ['funnel', 'quality', 'timeToHire']
}

class AnalyticsWebSocketManager {
  private io: SocketIOServer;
  private subscriptions: Map<string, AnalyticsSubscription> = new Map();
  private updateInterval: NodeJS.Timeout | null = null;

  constructor(httpServer: HTTPServer) {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        methods: ['GET', 'POST'],
      },
    });

    this.setupConnectionHandlers();
  }

  private setupConnectionHandlers() {
    this.io.on('connection', (socket: Socket) => {
      console.log(`📡 Client connected: ${socket.id}`);

      // Subscribe to specific metrics
      socket.on('subscribe', (data: { userId: string; metrics: string[] }) => {
        this.subscriptions.set(socket.id, data);
        console.log(`✅ Client ${socket.id} subscribed to: ${data.metrics.join(', ')}`);

        // Send initial data
        this.sendMetricsUpdate(socket, data.metrics);
      });

      // Start broadcasting updates
      socket.on('start-updates', (data: { interval?: number }) => {
        const interval = data.interval || 30000; // Default 30 seconds

        if (!this.updateInterval) {
          this.startBroadcasting(interval);
        }
      });

      // Stop broadcasting
      socket.on('stop-updates', () => {
        console.log(`⏹️ Client ${socket.id} stopped updates`);
      });

      // Handle disconnect
      socket.on('disconnect', () => {
        this.subscriptions.delete(socket.id);
        console.log(`❌ Client disconnected: ${socket.id}`);

        // Stop broadcasting if no subscribers
        if (this.subscriptions.size === 0 && this.updateInterval) {
          clearInterval(this.updateInterval);
          this.updateInterval = null;
        }
      });

      // Error handling
      socket.on('error', (error) => {
        console.error(`Socket error for ${socket.id}:`, error);
      });
    });
  }

  private startBroadcasting(interval: number) {
    console.log(`📢 Starting analytics broadcast every ${interval}ms`);

    this.updateInterval = setInterval(async () => {
      for (const [socketId, subscription] of this.subscriptions.entries()) {
        const socket = this.io.sockets.sockets.get(socketId);
        if (socket) {
          await this.sendMetricsUpdate(socket, subscription.metrics);
        }
      }
    }, interval);
  }

  private async sendMetricsUpdate(socket: Socket, metrics: string[]) {
    try {
      const updates: any = {};

      for (const metric of metrics) {
        switch (metric) {
          case 'funnel':
            updates.funnel = await analyticsService.getFunnelMetrics();
            break;
          case 'quality':
            updates.quality = await analyticsService.getQualityMetrics();
            break;
          case 'timeToHire':
            updates.timeToHire = await analyticsService.getTimeToHireMetrics();
            break;
          case 'costPerHire':
            updates.costPerHire = await analyticsService.getCostPerHireMetrics();
            break;
          case 'diversity':
            updates.diversity = await analyticsService.getDiversityMetrics();
            break;
          case 'pipeline':
            updates.pipeline = await analyticsService.getPipelineMetrics();
            break;
        }
      }

      socket.emit('metrics-update', {
        timestamp: new Date().toISOString(),
        data: updates,
      });
    } catch (error) {
      console.error('Failed to send metrics update:', error);
      socket.emit('error', { message: 'Failed to fetch metrics' });
    }
  }

  // Public method to manually broadcast to all connected clients
  async broadcastUpdate(metrics: string[]) {
    const updates: any = {};

    for (const metric of metrics) {
      switch (metric) {
        case 'funnel':
          updates.funnel = await analyticsService.getFunnelMetrics();
          break;
        case 'quality':
          updates.quality = await analyticsService.getQualityMetrics();
          break;
        case 'timeToHire':
          updates.timeToHire = await analyticsService.getTimeToHireMetrics();
          break;
        case 'costPerHire':
          updates.costPerHire = await analyticsService.getCostPerHireMetrics();
          break;
        case 'diversity':
          updates.diversity = await analyticsService.getDiversityMetrics();
          break;
        case 'pipeline':
          updates.pipeline = await analyticsService.getPipelineMetrics();
          break;
      }
    }

    this.io.emit('metrics-update', {
      timestamp: new Date().toISOString(),
      data: updates,
    });
  }

  getIO() {
    return this.io;
  }
}

export default AnalyticsWebSocketManager;
