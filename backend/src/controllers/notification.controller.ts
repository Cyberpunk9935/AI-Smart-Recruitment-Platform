import { Response } from 'express';
import { AuthRequest } from '@middleware/auth';
import notificationService from '@services/notification.service';
import slaReminderService from '@services/slaReminder.service';

export class NotificationController {
  async list(req: AuthRequest, res: Response) {
    try {
      if (!req.userId) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '30'), 10) || 30));
      const data = await notificationService.getNotificationsForUser(req.userId, limit);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load notifications',
      });
    }
  }

  async markAsRead(req: AuthRequest, res: Response) {
    try {
      if (!req.userId) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const updated = await notificationService.markAsRead(req.params.id, req.userId);
      res.status(200).json({ success: true, data: updated });
    } catch (error: any) {
      const status = error.message === 'Notification not found' ? 404 : 500;
      res.status(status).json({
        success: false,
        error: error.message || 'Failed to update notification',
      });
    }
  }

  async markAllAsRead(req: AuthRequest, res: Response) {
    try {
      if (!req.userId) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const data = await notificationService.markAllAsRead(req.userId);
      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to mark notifications as read',
      });
    }
  }

  async getSlaSummary(_req: AuthRequest, res: Response) {
    try {
      const summary = await slaReminderService.getSlaSummary();
      res.status(200).json({ success: true, data: summary });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to compute SLA summary',
      });
    }
  }

  async runSlaScan(_req: AuthRequest, res: Response) {
    try {
      const result = await slaReminderService.runScanCycle();
      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to execute SLA & reminder scan',
      });
    }
  }
}

export default new NotificationController();
