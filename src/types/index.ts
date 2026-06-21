export interface City {
  id: string;
  name: string;
  storeCount: number;
}

export interface Store {
  id: string;
  name: string;
  cityId: string;
  cityName: string;
  address: string;
  manager: string;
  phone: string;
  distance?: number;
}

export interface Brand {
  id: string;
  name: string;
  spec: string;
  price: number;
}

export interface InventoryBatch {
  id: string;
  batchNo: string;
  brandId: string;
  brandName: string;
  quantity: number;
  expireDate: string;
  daysToExpire: number;
  inDate: string;
  storeId: string;
  storeName: string;
}

export interface StoreInventory {
  storeId: string;
  storeName: string;
  cityId: string;
  cityName: string;
  totalQuantity: number;
  expire30Quantity: number;
  expire60Quantity: number;
  expire90Quantity: number;
  monthlyConsumption: number;
  brandInventory: BrandInventory[];
}

export interface BrandInventory {
  brandId: string;
  brandName: string;
  spec: string;
  price: number;
  totalQuantity: number;
  expire30Quantity: number;
  expire60Quantity: number;
  expire90Quantity: number;
  monthlyConsumption: number;
  batches: InventoryBatch[];
}

export interface TransferSuggestion {
  id: string;
  fromStoreId: string;
  fromStoreName: string;
  fromCity: string;
  toStoreId: string;
  toStoreName: string;
  toCity: string;
  brandId: string;
  brandName: string;
  spec: string;
  suggestedQuantity: number;
  maxTransferQuantity: number;
  minReceiveQuantity: number;
  fromMonthlyConsumption: number;
  toMonthlyConsumption: number;
  fromStockDays: number;
  toStockDays: number;
  distance: number;
  estimatedSavings: number;
  priority: 'high' | 'medium' | 'low';
}

export interface TransferApplication {
  id: string;
  applicationNo: string;
  status: 'pending' | 'approved' | 'rejected' | 'shipping' | 'delivered' | 'completed' | 'abnormal';
  fromStoreId: string;
  fromStoreName: string;
  toStoreId: string;
  toStoreName: string;
  brandId: string;
  brandName: string;
  spec: string;
  batchNo: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  reason: string;
  expireDate: string;
  daysToExpire: number;
  applyTime: string;
  applyBy: string;
  approveTime?: string;
  approveBy?: string;
  approveComment?: string;
  shippingTime?: string;
  shippingBy?: string;
  coldPackPhoto?: string;
  deliveryTime?: string;
  deliveryBy?: string;
  actualQuantity?: number;
  shortageQuantity?: number;
  abnormalReason?: string;
  responsibilityConfirmed?: boolean;
  responsibilityParty?: 'sender' | 'receiver' | 'logistics';
  completeTime?: string;
  savedAmount?: number;
}

export interface ApprovalItem {
  applicationId: string;
  applicationNo: string;
  fromStoreName: string;
  toStoreName: string;
  brandName: string;
  quantity: number;
  expireDate: string;
  daysToExpire: number;
  distance: number;
  toStoreAppointments: number;
  applyTime: string;
  reason: string;
  unitPrice: number;
  estimatedSavings: number;
}

export interface LogisticsTask {
  applicationId: string;
  applicationNo: string;
  type: 'outbound' | 'inbound';
  status: 'pending' | 'in_progress' | 'completed' | 'abnormal';
  fromStoreName: string;
  toStoreName: string;
  brandName: string;
  spec: string;
  batchNo: string;
  quantity: number;
  expireDate: string;
  operatorName?: string;
  operateTime?: string;
  coldPackPhoto?: string;
  scanCodes?: string[];
}

export interface AbnormalRecord {
  id: string;
  applicationId: string;
  applicationNo: string;
  type: 'shortage' | 'damage' | 'expired';
  quantity: number;
  description: string;
  reportedBy: string;
  reportTime: string;
  status: 'pending' | 'confirmed' | 'resolved';
  responsibilityParty?: 'sender' | 'receiver' | 'logistics';
  handler?: string;
  handleTime?: string;
  handleComment?: string;
}

export interface ReviewRecord {
  id: string;
  applicationId: string;
  applicationNo: string;
  fromStoreName: string;
  toStoreName: string;
  brandName: string;
  spec: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  savedAmount: number;
  expireDate: string;
  daysToExpireAtTransfer: number;
  completeTime: string;
  transferDuration: number;
}

export interface HighRiskStore {
  storeId: string;
  storeName: string;
  cityName: string;
  riskLevel: 'high' | 'medium' | 'low';
  totalExpire30Days: number;
  totalExpire60Days: number;
  totalExpire90Days: number;
  estimatedLossAmount: number;
  topBrands: {
    brandName: string;
    expire30Quantity: number;
    expire60Quantity: number;
  }[];
  weeklyChange: number;
}

export interface WeeklyStats {
  weekStart: string;
  weekEnd: string;
  totalTransferCount: number;
  totalTransferQuantity: number;
  totalSavedAmount: number;
  avgTransferDuration: number;
  abnormalCount: number;
  topTransferBrands: {
    brandName: string;
    quantity: number;
    savedAmount: number;
  }[];
  cityTransferStats: {
    cityName: string;
    transferOutCount: number;
    transferInCount: number;
    savedAmount: number;
  }[];
}

export interface UserInfo {
  id: string;
  name: string;
  role: 'regional_manager' | 'store_manager' | 'warehouse_keeper';
  storeId?: string;
  storeName?: string;
  cityId?: string;
  cityName?: string;
  avatar?: string;
  phone: string;
}

export type ExpireFilterType = 'all' | '30' | '60' | '90';
