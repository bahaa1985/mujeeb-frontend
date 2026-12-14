import api from './axios';
import type {NotificationsResponse} from "../types/notifications"

export const notificationsAPI = {
  // 1. جلب قائمة الإشعارات الخاصة بالمستخدم
  getNotifications: async (pharmacyId: number, page: number = 1, limit: number = 20): Promise<NotificationsResponse> => {
    const response = await api.get<NotificationsResponse>('notifications', {
      params: { page, limit, pharmacyId }
    });
    return response.data;
  },

  // 2. تحديد كل الإشعارات كمقروءة
  markAllAsRead: async (): Promise<NotificationsResponse> => {
    const response = await api.patch<NotificationsResponse>('notifications/read');
    return response.data;
  }
};