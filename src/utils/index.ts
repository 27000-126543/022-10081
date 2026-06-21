import dayjs from 'dayjs';
import type { ExpireFilterType } from '@/types';

export const formatMoney = (amount: number): string => {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export const formatDate = (date: string | Date, format: string = 'YYYY-MM-DD'): string => {
  return dayjs(date).format(format);
};

export const formatDateTime = (date: string | Date): string => {
  return dayjs(date).format('YYYY-MM-DD HH:mm');
};

export const getExpireTagClass = (daysToExpire: number): string => {
  if (daysToExpire <= 30) return 'tagExpire30';
  if (daysToExpire <= 60) return 'tagExpire60';
  if (daysToExpire <= 90) return 'tagExpire90';
  return 'tagPrimary';
};

export const getExpireTagText = (daysToExpire: number): string => {
  if (daysToExpire <= 30) return `临期${daysToExpire}天`;
  if (daysToExpire <= 60) return `效期${daysToExpire}天`;
  if (daysToExpire <= 90) return `效期${daysToExpire}天`;
  return '正常';
};

export const getExpireColor = (daysToExpire: number): string => {
  if (daysToExpire <= 30) return '#ff4d4f';
  if (daysToExpire <= 60) return '#faad14';
  if (daysToExpire <= 90) return '#52c41a';
  return '#1890ff';
};

export const getExpireFilterQuantity = (
  inventory: { expire30Quantity: number; expire60Quantity: number; expire90Quantity: number; totalQuantity: number },
  filter: ExpireFilterType
): number => {
  switch (filter) {
    case '30':
      return inventory.expire30Quantity;
    case '60':
      return inventory.expire30Quantity + inventory.expire60Quantity;
    case '90':
      return inventory.expire30Quantity + inventory.expire60Quantity + inventory.expire90Quantity;
    default:
      return inventory.totalQuantity;
  }
};

export const getStatusText = (status: string): string => {
  const statusMap: Record<string, string> = {
    pending: '待审批',
    approved: '已批准',
    rejected: '已驳回',
    shipping: '运输中',
    delivered: '已送达',
    completed: '已完成',
    abnormal: '异常',
  };
  return statusMap[status] || status;
};

export const getStatusClass = (status: string): string => {
  const classMap: Record<string, string> = {
    pending: 'tagWarning',
    approved: 'tagPrimary',
    rejected: 'tagError',
    shipping: 'tagPrimary',
    delivered: 'tagWarning',
    completed: 'tagSuccess',
    abnormal: 'tagError',
  };
  return classMap[status] || 'tagPrimary';
};

export const getRiskLevelText = (level: string): string => {
  const levelMap: Record<string, string> = {
    high: '高风险',
    medium: '中风险',
    low: '低风险',
  };
  return levelMap[level] || level;
};

export const getRiskLevelClass = (level: string): string => {
  const classMap: Record<string, string> = {
    high: 'tagError',
    medium: 'tagWarning',
    low: 'tagSuccess',
  };
  return classMap[level] || 'tagPrimary';
};

export const getPriorityText = (priority: string): string => {
  const priorityMap: Record<string, string> = {
    high: '高优先级',
    medium: '中优先级',
    low: '低优先级',
  };
  return priorityMap[priority] || priority;
};

export const getPriorityClass = (priority: string): string => {
  const classMap: Record<string, string> = {
    high: 'tagError',
    medium: 'tagWarning',
    low: 'tagPrimary',
  };
  return classMap[priority] || 'tagPrimary';
};

export const getRoleText = (role: string): string => {
  const roleMap: Record<string, string> = {
    regional_manager: '区域运营经理',
    store_manager: '门店店长',
    warehouse_keeper: '库管',
  };
  return roleMap[role] || role;
};

export const calculateStockDays = (quantity: number, monthlyConsumption: number): number => {
  if (monthlyConsumption <= 0) return 999;
  return Math.round((quantity / monthlyConsumption) * 30);
};

export const getStockDaysText = (days: number): string => {
  if (days <= 7) return '紧急缺货';
  if (days <= 15) return '库存紧张';
  if (days <= 30) return '库存正常';
  if (days <= 60) return '库存充足';
  return '库存积压';
};

export const getStockDaysClass = (days: number): string => {
  if (days <= 7) return 'tagError';
  if (days <= 15) return 'tagWarning';
  if (days <= 30) return 'tagPrimary';
  if (days <= 60) return 'tagSuccess';
  return 'tagWarning';
};

export const scanCode = async (): Promise<string | null> => {
  try {
    const result = await Taro.scanCode({
      onlyFromCamera: false,
      scanType: ['qrCode', 'barCode'],
    });
    console.log('[Scan] Scan result:', result.result);
    return result.result;
  } catch (error) {
    console.error('[Scan] Scan failed:', error);
    Taro.showToast({ title: '扫码失败', icon: 'none' });
    return null;
  }
};

export const chooseImage = async (): Promise<string | null> => {
  try {
    const result = await Taro.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
    });
    console.log('[Image] Image selected:', result.tempFilePaths[0]);
    return result.tempFilePaths[0];
  } catch (error) {
    console.error('[Image] Choose image failed:', error);
    Taro.showToast({ title: '选择图片失败', icon: 'none' });
    return null;
  }
};

export const showToast = (title: string, icon: 'success' | 'error' | 'none' = 'none'): void => {
  Taro.showToast({
    title,
    icon,
    duration: 2000,
  });
};

export const showModal = async (title: string, content: string, showCancel: boolean = true): Promise<boolean> => {
  try {
    const result = await Taro.showModal({
      title,
      content,
      showCancel,
      confirmText: '确定',
      cancelText: '取消',
    });
    return result.confirm;
  } catch (error) {
    console.error('[Modal] Show modal failed:', error);
    return false;
  }
};

export const debounce = <T extends (...args: any[]) => any>(fn: T, delay: number): ((...args: Parameters<T>) => void) => {
  let timer: NodeJS.Timeout | null = null;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};
