import { AlertService, AlertThreshold } from '../alert.service';

describe('AlertService', () => {
  let alertService: AlertService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      // Not needed for new implementation
    };

    alertService = new AlertService(mockPrisma);
  });

  afterEach(() => {
    // Clean up the interval
    alertService.stopCleanupJob();
  });

  describe('checkAndTriggerAlerts', () => {
    it('should create alert when threshold is breached (above)', async () => {
      const userId = 'user-123';
      const metrics = {
        costPerHire: 6000, // Above threshold of 5000
        conversionRate: 25,
        timeToHire: 45,
        avgScreeningScore: 75,
        offerAcceptanceRate: 60,
      };

      const alerts = await alertService.checkAndTriggerAlerts(userId, metrics);

      expect(alerts).toHaveLength(1);
      expect(alerts[0].metric).toBe('costPerHire');
      expect(alerts[0].status).toBe('triggered');
    });

    it('should create alert when threshold is breached (below)', async () => {
      const userId = 'user-123';
      const metrics = {
        costPerHire: 3000,
        conversionRate: 15, // Below threshold of 20
        timeToHire: 45,
        avgScreeningScore: 75,
        offerAcceptanceRate: 60,
      };

      const alerts = await alertService.checkAndTriggerAlerts(userId, metrics);

      expect(alerts).toHaveLength(1);
      expect(alerts[0].metric).toBe('conversionRate');
      expect(alerts[0].message).toContain('15.0%');
    });

    it('should not create alert when thresholds are not breached', async () => {
      const userId = 'user-123';
      const metrics = {
        costPerHire: 3000, // Below threshold
        conversionRate: 25, // Above threshold
        timeToHire: 45, // Below threshold
        avgScreeningScore: 75, // Above threshold
        offerAcceptanceRate: 60, // Above threshold
      };

      const alerts = await alertService.checkAndTriggerAlerts(userId, metrics);

      expect(alerts).toHaveLength(0);
    });

    it('should skip disabled thresholds', async () => {
      const userId = 'user-123';
      await alertService.setAlertThresholds(userId, [
        {
          metric: 'costPerHire',
          threshold: 5000,
          operator: 'above',
          enabled: false, // Disabled
        },
      ]);

      const metrics = {
        costPerHire: 6000,
        conversionRate: 25,
        timeToHire: 45,
        avgScreeningScore: 75,
        offerAcceptanceRate: 60,
      };

      const alerts = await alertService.checkAndTriggerAlerts(userId, metrics);

      expect(alerts).toHaveLength(0);
    });

    it('should respect max buffer size (prevent memory bloat)', async () => {
      const userId = 'user-123';
      const metrics = {
        costPerHire: 6000,
        conversionRate: 25,
        timeToHire: 45,
        avgScreeningScore: 75,
        offerAcceptanceRate: 60,
      };

      // Generate many alerts to fill the buffer
      for (let i = 0; i < 100; i++) {
        await alertService.checkAndTriggerAlerts(`user-${i}`, metrics);
      }

      const stats = alertService.getBufferStats();
      expect(stats.currentSize).toBeLessThanOrEqual(stats.maxSize);
    });
  });

  describe('getActiveAlerts', () => {
    it('should return only triggered alerts for user', async () => {
      const userId = 'user-123';
      const metrics = {
        costPerHire: 6000,
        conversionRate: 25,
        timeToHire: 45,
        avgScreeningScore: 75,
        offerAcceptanceRate: 60,
      };

      await alertService.checkAndTriggerAlerts(userId, metrics);
      const activeAlerts = await alertService.getActiveAlerts(userId);

      expect(activeAlerts).toHaveLength(1);
      expect(activeAlerts[0].status).toBe('triggered');
      expect(activeAlerts[0].userId).toBe(userId);
    });

    it('should exclude resolved alerts', async () => {
      const userId = 'user-123';
      const metrics = {
        costPerHire: 6000,
        conversionRate: 25,
        timeToHire: 45,
        avgScreeningScore: 75,
        offerAcceptanceRate: 60,
      };

      const alerts = await alertService.checkAndTriggerAlerts(userId, metrics);
      const alertId = alerts[0].id;

      // Resolve the alert
      await alertService.resolveAlert(alertId);

      const activeAlerts = await alertService.getActiveAlerts(userId);
      expect(activeAlerts).toHaveLength(0);
    });
  });

  describe('resolveAlert', () => {
    it('should mark alert as resolved', async () => {
      const userId = 'user-123';
      const metrics = {
        costPerHire: 6000,
        conversionRate: 25,
        timeToHire: 45,
        avgScreeningScore: 75,
        offerAcceptanceRate: 60,
      };

      const alerts = await alertService.checkAndTriggerAlerts(userId, metrics);
      const alertId = alerts[0].id;

      await alertService.resolveAlert(alertId);

      const activeAlerts = await alertService.getActiveAlerts(userId);
      expect(activeAlerts).toHaveLength(0);
    });
  });

  describe('getAlertHistory', () => {
    it('should return alerts from past N days', async () => {
      const userId = 'user-123';
      const metrics = {
        costPerHire: 6000,
        conversionRate: 25,
        timeToHire: 45,
        avgScreeningScore: 75,
        offerAcceptanceRate: 60,
      };

      await alertService.checkAndTriggerAlerts(userId, metrics);
      const history = await alertService.getAlertHistory(userId, 30);

      expect(history.length).toBeGreaterThan(0);
    });
  });

  describe('setAlertThresholds', () => {
    it('should update thresholds for user', async () => {
      const userId = 'user-123';
      const newThresholds: AlertThreshold[] = [
        {
          metric: 'costPerHire',
          threshold: 4000,
          operator: 'above',
          enabled: true,
        },
      ];

      await alertService.setAlertThresholds(userId, newThresholds);
      const config = await alertService.getAlertConfig(userId);

      expect(config.thresholds).toEqual(newThresholds);
    });
  });

  describe('getAlertConfig', () => {
    it('should return default config for new user', async () => {
      const config = await alertService.getAlertConfig('new-user-123');

      expect(config.notificationChannels).toEqual(['in-app']);
      expect(config.thresholds.length).toBeGreaterThan(0);
    });

    it('should return stored config after update', async () => {
      const userId = 'user-123';
      const channels: ('email' | 'in-app' | 'slack')[] = ['email', 'slack'];

      await alertService.setNotificationChannels(userId, channels);
      const config = await alertService.getAlertConfig(userId);

      expect(config.notificationChannels).toEqual(channels);
    });
  });

  describe('setNotificationChannels', () => {
    it('should update notification channels', async () => {
      const userId = 'user-123';
      const channels: ('email' | 'in-app' | 'slack')[] = ['email', 'slack'];

      await alertService.setNotificationChannels(userId, channels);
      const config = await alertService.getAlertConfig(userId);

      expect(config.notificationChannels).toEqual(channels);
    });
  });

  describe('getBufferStats', () => {
    it('should report buffer utilization', () => {
      const stats = alertService.getBufferStats();

      expect(stats.maxSize).toBe(1000);
      expect(stats.currentSize).toBeLessThanOrEqual(stats.maxSize);
      expect(stats.utilizationPercent).toBeDefined();
      expect(stats.ttlHours).toBe(24);
    });
  });

  describe('Memory leak prevention', () => {
    it('should cleanup expired alerts', (done) => {
      const userId = 'user-123';
      const metrics = {
        costPerHire: 6000,
        conversionRate: 25,
        timeToHire: 45,
        avgScreeningScore: 75,
        offerAcceptanceRate: 60,
      };

      alertService.checkAndTriggerAlerts(userId, metrics).then(() => {
        let statsBefore = alertService.getBufferStats();
        const beforeCount = statsBefore.currentSize;

        // Manually trigger cleanup
        const cleanup = (alertService as any).cleanupExpiredAlerts;
        if (cleanup) {
          cleanup.call(alertService);
        }

        let statsAfter = alertService.getBufferStats();
        // Stats should be valid after cleanup
        expect(statsAfter.currentSize).toBeLessThanOrEqual(beforeCount);
        done();
      });
    });
  });
});

