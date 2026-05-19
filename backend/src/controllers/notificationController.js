const prisma = require('../config/database');

const getNotifications = async (req, res, next) => {
  try {
    const page  = Math.max(parseInt(req.query.page)  || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);
    const skip  = (page - 1) * limit;
    const where = { userId: req.user.id };

    const [items, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: req.user.id, read: false } }),
    ]);

    res.status(200).json({
      notifications: items,
      unreadCount,
      pagination   : { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) { next(error); }
};

const markRead = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id);
    const existing = await prisma.notification.findUnique({ where: { id } });
    if (!existing || existing.userId !== req.user.id)
      return res.status(404).json({ message: 'Notification not found' });

    await prisma.notification.update({ where: { id }, data: { read: true } });
    const unreadCount = await prisma.notification.count({ where: { userId: req.user.id, read: false } });
    res.status(200).json({ message: 'Marked as read', unreadCount });
  } catch (error) { next(error); }
};

const markAllRead = async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user.id, read: false },
      data : { read: true },
    });
    res.status(200).json({ message: 'All marked as read', unreadCount: 0 });
  } catch (error) { next(error); }
};

module.exports = { getNotifications, markRead, markAllRead };
