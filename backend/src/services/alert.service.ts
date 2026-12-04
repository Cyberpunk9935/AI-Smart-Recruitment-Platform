import { PrismaClient } from '@prisma/client';

export interface AlertThreshold {
  metric: string;
  threshold: number;
  operator: 'above' | 'below';
  enabled: boolean;
}

export interface AlertConfig {
  userId: string;
  thresholds: AlertThreshold[];
  notificationChannels: ('email' | 'in-app' | 'slack')[];
}

export interface Alert {
  id: string;
  userId: string;
  metric: string;
  currentValue: number;
  threshold: number;
  status: 'triggered' | 'resolved';
  timestamp: Date;
  message: string;
}

/**
 * AlertService - Manages alerts with memory management and cleanup
 *
 * CRITICAL FIX: Replaced unbounded activeAlerts Map with:
 * 1. Limited-size circular buffer (max 1000 alerts)
 * 2. Automatic cleanup of old alerts (every 60 seconds)
 * 3. TTL-based expiration (24 hours default)
 *
 * This prevents the memory leak identified in baseline review.
 * Production deployment should use database persistence (see Week 2-3 work).
 */
export class AlertService {
  private prisma: PrismaClient;
  private alertConfigs: Map<string, AlertConfig> = new Map();

  // Fixed-size circular buffer to prevent unbounded growth
  private activeAlerts: Alert[] = [];
  private readonly MAX_ALERTS = 1000;
  private readonly ALERT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
  private cleanupIntervalId: NodeJS.Timeout | null = null;

  private DEFAULT_THRESHOLDS: AlertThreshold[] = [
    {
      metric: 'conversionRate',
      threshold: 20,
      operator: 'below',
      enabled: true,
    },
    {
      metric: 'costPerHire',
      threshold: 5000,
      operator: 'above',
      enabled: true,
    },
    {
      metric: 'timeToHire',
      threshold: 60,
      operator: 'above',
      enabled: true,
    },
    {
      metric: 'avgScreeningScore',
      threshold: 50,
      operator: 'below',
      enabled: true,
    },
    {
      metric: 'offerAcceptanceRate',
      threshold: 50,
      operator: 'below',
      enabled: true,
    },
  ];

  constructor(prisma?: PrismaClient) {
    this.prisma = prisma || new PrismaClient();
    this.startCleanupJob();
  }

  /**
   * Start periodic cleanup job to prevent memory bloat
   * Runs every 60 seconds to clean expired alerts
   */
  private startCleanupJob() {
    if (this.cleanupIntervalId) return;

    this.cleanupIntervalId = setInterval(() => {
      this.cleanupExpiredAlerts();
    }, 60 * 1000); // Every 60 seconds

    // Allow process to exit even if this interval is running
    if (this.cleanupIntervalId.unref) {
      this.cleanupIntervalId.unref();
    }
  }

  /**
   * Stop cleanup job (for testing and graceful shutdown)
   */
  stopCleanupJob() {
    if (this.cleanupIntervalId) {
      clearInterval(this.cleanupIntervalId);
      this.cleanupIntervalId = null;
    }
  }

  /**
   * Remove alerts older than TTL
   */
  private cleanupExpiredAlerts() {
    const now = Date.now();
    const beforeCount = this.activeAlerts.length;

    this.activeAlerts = this.activeAlerts.filter((alert) => {
      const alertAge = now - alert.timestamp.getTime();
      return alertAge < this.ALERT_TTL_MS;
    });

    const cleaned = beforeCount - this.activeAlerts.length;
    if (cleaned > 0) {
      console.log(`🧹 Cleaned ${cleaned} expired alerts (TTL: ${this.ALERT_TTL_MS / 1000 / 60 / 60}h)`);
    }
  }

  /**
   * Add alert to buffer with size management
   */
  private addAlert(alert: Alert) {
    this.activeAlerts.push(alert);

    // If buffer exceeds max size, remove oldest alerts (FIFO)
    if (this.activeAlerts.length > this.MAX_ALERTS) {
      const toRemove = this.activeAlerts.length - this.MAX_ALERTS;
      this.activeAlerts.splice(0, toRemove);
      console.log(`⚠️ Alert buffer full: removed ${toRemove} oldest alerts`);
    }
  }

  /**
   * Check metrics and trigger alerts
   */
  async checkAndTriggerAlerts(userId: string, metrics: any): Promise<Alert[]> {
    const config = await this.getAlertConfig(userId);
    const alerts: Alert[] = [];

    for (const threshold of config.thresholds) {
      if (!threshold.enabled) continue;

      let currentValue: number | null = null;
      const metric = threshold.metric;

      // Extract metric value from analytics data
      switch (threshold.metric) {
        case 'conversionRate':
          currentValue = metrics.conversionRate;
          break;
        case 'costPerHire':
          currentValue = metrics.costPerHire;
          break;
        case 'timeToHire':
          currentValue = metrics.timeToHire;
          break;
        case 'avgScreeningScore':
          currentValue = metrics.avgScreeningScore;
          break;
        case 'offerAcceptanceRate':
          currentValue = metrics.offerAcceptanceRate;
          break;
      }

      if (currentValue === null) continue;

      // Check if threshold is breached
      const isBreached =
        threshold.operator === 'above'
          ? currentValue > threshold.threshold
          : currentValue < threshold.threshold;

      if (isBreached) {
        const message = this.generateAlertMessage(metric, currentValue, threshold);
        const alert: Alert = {
          id: `${userId}-${metric}-${Date.now()}`,
          userId,
          metric,
          currentValue,
          threshold: threshold.threshold,
          status: 'triggered',
          timestamp: new Date(),
          message,
        };

        this.addAlert(alert);
        alerts.push(alert);

        // Send notifications (async, non-blocking)
        this.notifyAlert(config, alert).catch((err) =>
          console.error('Notification error:', err)
        );
      }
    }

    return alerts;
  }

  /**
   * Generate human-readable alert message
   */
  private generateAlertMessage(
    metric: string,
    currentValue: number,
    threshold: AlertThreshold
  ): string {
    const messages: Record<string, string> = {
      conversionRate: `⚠️ Conversion rate has dropped to ${currentValue.toFixed(1)}% (threshold: ${threshold.threshold}%)`,
      costPerHire: `⚠️ Cost per hire has risen to $${Math.round(currentValue)} (threshold: $${threshold.threshold})`,
      timeToHire: `⚠️ Time-to-hire has exceeded ${Math.round(currentValue)} days (threshold: ${threshold.threshold} days)`,
      avgScreeningScore: `⚠️ Average screening score dropped to ${currentValue.toFixed(1)}/100 (threshold: ${threshold.threshold}/100)`,
      offerAcceptanceRate: `⚠️ Offer acceptance rate is at ${currentValue.toFixed(1)}% (threshold: ${threshold.threshold}%)`,
    };

    return messages[metric] || 'Alert threshold breached';
  }

  /**
   * Send alert notifications
   */
  private async notifyAlert(config: AlertConfig, alert: Alert) {
    for (const channel of config.notificationChannels) {
      try {
        switch (channel) {
          case 'email':
            await this.sendEmailAlert(config.userId, alert);
            break;
          case 'in-app':
            await this.createInAppNotification(config.userId, alert);
            break;
          case 'slack':
            await this.sendSlackAlert(config.userId, alert);
            break;
        }
      } catch (error) {
        console.error(`Failed to send ${channel} alert for ${config.userId}:`, error);
      }
    }
  }

  /**
   * Send email notification
   */
  private async sendEmailAlert(userId: string, alert: Alert) {
    // TODO: Integrate with real email service (Nodemailer, SendGrid, etc.)
    console.log(`📧 Email Alert for ${userId}: ${alert.message}`);
  }

  /**
   * Create in-app notification
   */
  private async createInAppNotification(userId: string, alert: Alert) {
    // TODO: Store in database when notification table is available
    console.log(`🔔 In-App notification for ${userId}: ${alert.message}`);
  }

  /**
   * Send Slack notification
   */
  private async sendSlackAlert(userId: string, alert: Alert) {
    // TODO: Integrate with Slack API
    console.log(`💬 Slack Alert for ${userId}: ${alert.message}`);
  }

  /**
   * Set custom alert thresholds for a user
   */
  async setAlertThresholds(userId: string, thresholds: AlertThreshold[]) {
    const config = this.alertConfigs.get(userId) || this.getDefaultConfig(userId);
    config.thresholds = thresholds;
    this.alertConfigs.set(userId, config);
  }

  /**
   * Set notification channels for a user
   */
  async setNotificationChannels(
    userId: string,
    channels: ('email' | 'in-app' | 'slack')[]
  ) {
    const config = this.alertConfigs.get(userId) || this.getDefaultConfig(userId);
    config.notificationChannels = channels;
    this.alertConfigs.set(userId, config);
  }

  /**
   * Get user's alert configuration
   */
  async getAlertConfig(userId: string): Promise<AlertConfig> {
    const config = this.alertConfigs.get(userId);
    if (config) return config;

    return this.getDefaultConfig(userId);
  }

  /**
   * Get default alert configuration
   */
  private getDefaultConfig(userId: string): AlertConfig {
    return {
      userId,
      thresholds: this.DEFAULT_THRESHOLDS,
      notificationChannels: ['in-app'],
    };
  }

  /**
   * Get active alerts for a user (not resolved)
   */
  async getActiveAlerts(userId: string): Promise<Alert[]> {
    return this.activeAlerts.filter(
      (alert) => alert.userId === userId && alert.status === 'triggered'
    );
  }

  /**
   * Resolve an alert
   */
  async resolveAlert(alertId: string) {
    const alert = this.activeAlerts.find((a) => a.id === alertId);
    if (alert) {
      alert.status = 'resolved';
    }
  }

  /**
   * Get alert history for a user
   */
  async getAlertHistory(userId: string, days: number = 30): Promise<Alert[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    return this.activeAlerts.filter(
      (alert) => alert.userId === userId && alert.timestamp >= cutoffDate
    );
  }

  /**
   * Get current buffer size (for monitoring)
   */
  getBufferStats() {
    return {
      currentSize: this.activeAlerts.length,
      maxSize: this.MAX_ALERTS,
      utilizationPercent: Math.round((this.activeAlerts.length / this.MAX_ALERTS) * 100),
      ttlHours: this.ALERT_TTL_MS / (1000 * 60 * 60),
    };
  }
}

// Default export with real Prisma client
const prisma = new PrismaClient();
export default new AlertService(prisma);

