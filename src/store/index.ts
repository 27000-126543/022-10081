import { create } from 'zustand';
import type {
  City,
  Store,
  StoreInventory,
  TransferSuggestion,
  TransferApplication,
  ApprovalItem,
  LogisticsTask,
  AbnormalRecord,
  ReviewRecord,
  HighRiskStore,
  WeeklyStats,
  UserInfo,
  ExpireFilterType,
} from '@/types';
import {
  mockCities,
  mockStores,
  mockStoreInventories,
  mockTransferSuggestions,
  mockTransferApplications,
  mockApprovalItems,
  mockLogisticsTasks,
  mockAbnormalRecords,
  mockReviewRecords,
  mockHighRiskStores,
  mockWeeklyStats,
  mockCurrentUser,
} from '@/data/mockData';

interface AppState {
  cities: City[];
  stores: Store[];
  storeInventories: StoreInventory[];
  transferSuggestions: TransferSuggestion[];
  transferApplications: TransferApplication[];
  approvalItems: ApprovalItem[];
  logisticsTasks: LogisticsTask[];
  abnormalRecords: AbnormalRecord[];
  reviewRecords: ReviewRecord[];
  highRiskStores: HighRiskStore[];
  weeklyStats: WeeklyStats;
  currentUser: UserInfo;

  selectedCityId: string | null;
  selectedStoreId: string | null;
  expireFilter: ExpireFilterType;
  approvalTab: 'pending' | 'processed';
  logisticsTab: 'outbound' | 'inbound';
  reviewTab: 'records' | 'risk' | 'stats';

  setSelectedCityId: (id: string | null) => void;
  setSelectedStoreId: (id: string | null) => void;
  setExpireFilter: (filter: ExpireFilterType) => void;
  setApprovalTab: (tab: 'pending' | 'processed') => void;
  setLogisticsTab: (tab: 'outbound' | 'inbound') => void;
  setReviewTab: (tab: 'records' | 'risk' | 'stats') => void;

  approveApplication: (id: string, comment: string) => void;
  rejectApplication: (id: string, comment: string) => void;
  submitTransferApplication: (data: Partial<TransferApplication>) => void;
  completeOutbound: (id: string, coldPackPhoto: string, scanCodes: string[]) => void;
  completeInbound: (id: string, actualQuantity: number, abnormal?: { quantity: number; description: string }) => void;
  confirmResponsibility: (id: string, party: 'sender' | 'receiver' | 'logistics', comment: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  cities: mockCities,
  stores: mockStores,
  storeInventories: mockStoreInventories,
  transferSuggestions: mockTransferSuggestions,
  transferApplications: mockTransferApplications,
  approvalItems: mockApprovalItems,
  logisticsTasks: mockLogisticsTasks,
  abnormalRecords: mockAbnormalRecords,
  reviewRecords: mockReviewRecords,
  highRiskStores: mockHighRiskStores,
  weeklyStats: mockWeeklyStats,
  currentUser: mockCurrentUser,

  selectedCityId: 'c1',
  selectedStoreId: null,
  expireFilter: 'all',
  approvalTab: 'pending',
  logisticsTab: 'outbound',
  reviewTab: 'records',

  setSelectedCityId: (id) => set({ selectedCityId: id, selectedStoreId: null }),
  setSelectedStoreId: (id) => set({ selectedStoreId: id }),
  setExpireFilter: (filter) => set({ expireFilter: filter }),
  setApprovalTab: (tab) => set({ approvalTab: tab }),
  setLogisticsTab: (tab) => set({ logisticsTab: tab }),
  setReviewTab: (tab) => set({ reviewTab: tab }),

  approveApplication: (id, comment) => {
    set((state) => ({
      transferApplications: state.transferApplications.map((app) =>
        app.id === id
          ? {
              ...app,
              status: 'approved',
              approveTime: new Date().toISOString(),
              approveBy: state.currentUser.name,
              approveComment: comment,
            }
          : app
      ),
      approvalItems: state.approvalItems.filter((item) => item.applicationId !== id),
    }));
    console.log('[Approval] Application approved:', { id, comment });
  },

  rejectApplication: (id, comment) => {
    set((state) => ({
      transferApplications: state.transferApplications.map((app) =>
        app.id === id
          ? {
              ...app,
              status: 'rejected',
              approveTime: new Date().toISOString(),
              approveBy: state.currentUser.name,
              approveComment: comment,
            }
          : app
      ),
      approvalItems: state.approvalItems.filter((item) => item.applicationId !== id),
    }));
    console.log('[Approval] Application rejected:', { id, comment });
  },

  submitTransferApplication: (data) => {
    const newApplication: TransferApplication = {
      id: `ta${Date.now()}`,
      applicationNo: `DB${new Date().toISOString().slice(0, 10).replace(/-/g, '')}${String(Date.now()).slice(-4)}`,
      status: 'pending',
      fromStoreId: data.fromStoreId || '',
      fromStoreName: data.fromStoreName || '',
      toStoreId: data.toStoreId || '',
      toStoreName: data.toStoreName || '',
      brandId: data.brandId || '',
      brandName: data.brandName || '',
      spec: data.spec || '',
      batchNo: data.batchNo || '',
      quantity: data.quantity || 0,
      unitPrice: data.unitPrice || 0,
      totalAmount: (data.quantity || 0) * (data.unitPrice || 0),
      reason: data.reason || '',
      expireDate: data.expireDate || '',
      daysToExpire: data.daysToExpire || 0,
      applyTime: new Date().toISOString(),
      applyBy: data.applyBy || '',
    };
    set((state) => ({
      transferApplications: [newApplication, ...state.transferApplications],
    }));
    console.log('[Transfer] Application submitted:', newApplication);
  },

  completeOutbound: (id, coldPackPhoto, scanCodes) => {
    set((state) => ({
      transferApplications: state.transferApplications.map((app) =>
        app.id === id
          ? {
              ...app,
              status: 'shipping',
              shippingTime: new Date().toISOString(),
              shippingBy: state.currentUser.name,
              coldPackPhoto,
            }
          : app
      ),
      logisticsTasks: state.logisticsTasks.filter((task) => task.applicationId !== id),
    }));
    console.log('[Logistics] Outbound completed:', { id, coldPackPhoto, scanCodes });
  },

  completeInbound: (id, actualQuantity, abnormal) => {
    set((state) => {
      const application = state.transferApplications.find((app) => app.id === id);
      const shortageQuantity = abnormal ? abnormal.quantity : 0;

      const updatedApplications = state.transferApplications.map((app) =>
        app.id === id
          ? {
              ...app,
              status: abnormal ? 'abnormal' : 'completed',
              deliveryTime: new Date().toISOString(),
              deliveryBy: state.currentUser.name,
              actualQuantity,
              shortageQuantity,
              abnormalReason: abnormal?.description,
              responsibilityConfirmed: !abnormal,
              savedAmount: !abnormal ? app.totalAmount : app.totalAmount - shortageQuantity * app.unitPrice,
              completeTime: !abnormal ? new Date().toISOString() : undefined,
            }
          : app
      );

      let newAbnormalRecords = state.abnormalRecords;
      if (abnormal) {
        const newRecord: AbnormalRecord = {
          id: `ab${Date.now()}`,
          applicationId: id,
          applicationNo: application?.applicationNo || '',
          type: 'shortage',
          quantity: abnormal.quantity,
          description: abnormal.description,
          reportedBy: state.currentUser.name,
          reportTime: new Date().toISOString(),
          status: 'pending',
        };
        newAbnormalRecords = [newRecord, ...state.abnormalRecords];
      }

      return {
        transferApplications: updatedApplications,
        logisticsTasks: state.logisticsTasks.filter((task) => task.applicationId !== id),
        abnormalRecords: newAbnormalRecords,
      };
    });
    console.log('[Logistics] Inbound completed:', { id, actualQuantity, abnormal });
  },

  confirmResponsibility: (id, party, comment) => {
    set((state) => ({
      abnormalRecords: state.abnormalRecords.map((record) =>
        record.id === id
          ? {
              ...record,
              status: 'confirmed',
              responsibilityParty: party,
              handler: state.currentUser.name,
              handleTime: new Date().toISOString(),
              handleComment: comment,
            }
          : record
      ),
      transferApplications: state.transferApplications.map((app) =>
        app.id === (state.abnormalRecords.find((r) => r.id === id)?.applicationId || '')
          ? {
              ...app,
              responsibilityConfirmed: true,
              responsibilityParty: party,
              status: 'completed',
              completeTime: new Date().toISOString(),
            }
          : app
      ),
    }));
    console.log('[Abnormal] Responsibility confirmed:', { id, party, comment });
  },
}));
