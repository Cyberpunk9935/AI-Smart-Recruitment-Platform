import prisma from '@config/prisma';

export interface CreateNotificationInput {
  userId: string;
  title: string;
  message: string;
  type?: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | string;
  link?: string | null;
}

export class NotificationService {
  async getNotificationsForUser(userId: string, limit: number = 30) {
    const [notifications, unreadCount] = await Promise.all([
      prisma.inAppNotification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      prisma.inAppNotification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return { notifications, unreadCount };
  }

  async createNotification(input: CreateNotificationInput) {
    return prisma.inAppNotification.create({
      data: {
        userId: input.userId,
        title: input.title,
        message: input.message,
        type: input.type || 'INFO',
        link: input.link || null,
      },
    });
  }

  async notifyRoles(
    roles: string[],
    payload: Omit<CreateNotificationInput, 'userId'>
  ) {
    const users = await prisma.user.findMany({
      where: {
        role: { in: roles },
        isActive: true,
        accountStatus: 'ACTIVE',
      },
      select: { id: true },
    });

    if (users.length === 0) return [];

    return Promise.all(
      users.map((u) =>
        prisma.inAppNotification.create({
          data: {
            userId: u.id,
            title: payload.title,
            message: payload.message,
            type: payload.type || 'INFO',
            link: payload.link || null,
          },
        })
      )
    );
  }

  async markAsRead(notificationId: string, userId: string) {
    const existing = await prisma.inAppNotification.findFirst({
      where: { id: notificationId, userId },
    });

    if (!existing) {
      throw new Error('Notification not found');
    }

    return prisma.inAppNotification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId: string) {
    const result = await prisma.inAppNotification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    return { updatedCount: result.count };
  }
}

export default new NotificationService();
