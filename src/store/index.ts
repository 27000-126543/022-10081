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
  Brand,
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
  mockBrands,
} from '@/data/mockData';
import dayjs from 'dayjs';

interface AppState {
  cities: City[];
  stores: Store[];
  brands: Brand[];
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

  getBrandPrice: (brandId: string) => number;
  submitTransferApplication: (data: Partial<TransferApplication> & { brandId: string }) => void;
  approveApplication: (id: string, comment: string) => void;
  rejectApplication: (id: string, comment: string) => void;
  completeOutbound: (id: string, coldPackPhoto: string, scanCodes: string[]) => void;
  completeInbound: (id: string, actualQuantity: number, abnormal?: { quantity: number; description: string }) => void;
  confirmResponsibility: (id: string, party: 'sender' | 'receiver' | 'logistics', comment: string) => void;
  updateInventoryAfterTransfer: (fromStoreId: string, toStoreId: string, brandId: string, batchNo: string, quantity: number) => void;
  addReviewRecord: (application: TransferApplication) => void;
  updateWeeklyStats: (application: TransferApplication) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  cities: mockCities,
  stores: mockStores,
  brands: mockBrands,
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

  getBrandPrice: (brandId) => {
    const brand = get().brands.find((b) => b.id === brandId);
    return brand?.price || 0;
  },

  submitTransferApplication: (data) => {
    const brandPrice = get().getBrandPrice(data.brandId);
    const unitPrice = data.unitPrice || brandPrice;
    const quantity = data.quantity || 0;
    const totalAmount = quantity * unitPrice;

    const newApplication: TransferApplication = {
      id: `ta${Date.now()}`,
      applicationNo: `DB${dayjs().format('YYYYMMDD')}${String(Date.now()).slice(-4)}`,
      status: 'pending',
      fromStoreId: data.fromStoreId || '',
      fromStoreName: data.fromStoreName || '',
      toStoreId: data.toStoreId || '',
      toStoreName: data.toStoreName || '',
      brandId: data.brandId || '',
      brandName: data.brandName || '',
      spec: data.spec || '',
      batchNo: data.batchNo || '',
      quantity,
      unitPrice,
      totalAmount,
      reason: data.reason || '',
      expireDate: data.expireDate || '',
      daysToExpire: data.daysToExpire || 0,
      applyTime: new Date().toISOString(),
      applyBy: data.applyBy || get().currentUser.name,
    };

    const newApprovalItem: ApprovalItem = {
      applicationId: newApplication.id,
      applicationNo: newApplication.applicationNo,
      fromStoreName: newApplication.fromStoreName,
      toStoreName: newApplication.toStoreName,
      brandName: newApplication.brandName,
      quantity: newApplication.quantity,
      expireDate: newApplication.expireDate,
      daysToExpire: newApplication.daysToExpire,
      distance: 0,
      toStoreAppointments: 0,
      applyTime: newApplication.applyTime,
      reason: newApplication.reason,
      unitPrice: newApplication.unitPrice,
      estimatedSavings: newApplication.totalAmount,
    };

    set((state) => ({
      transferApplications: [newApplication, ...state.transferApplications],
      approvalItems: [newApprovalItem, ...state.approvalItems],
    }));

    console.log('[Transfer] Application submitted:', {
      id: newApplication.id,
      brand: newApplication.brandName,
      quantity,
      unitPrice,
      totalAmount,
    });
  },

  approveApplication: (id, comment) => {
    const state = get();
    const application = state.transferApplications.find((app) => app.id === id);

    if (!application) return;

    const outboundTask: LogisticsTask = {
      applicationId: application.id,
      applicationNo: application.applicationNo,
      type: 'outbound',
      status: 'pending',
      fromStoreName: application.fromStoreName,
      toStoreName: application.toStoreName,
      brandName: application.brandName,
      spec: application.spec,
      batchNo: application.batchNo,
      quantity: application.quantity,
      expireDate: application.expireDate,
    };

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
      logisticsTasks: [outboundTask, ...state.logisticsTasks],
    }));

    console.log('[Approval] Application approved, outbound task created:', {
      id,
      comment,
      outboundTaskId: outboundTask.applicationId,
    });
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

  updateInventoryAfterTransfer: (fromStoreId, toStoreId, brandId, batchNo, quantity) => {
    set((state) => {
      const updatedInventories = state.storeInventories.map((inv) => {
        if (inv.storeId === fromStoreId) {
          const updatedBrandInventory = inv.brandInventory.map((brandInv) => {
            if (brandInv.brandId === brandId) {
              const updatedBatches = brandInv.batches.map((batch) => {
                if (batch.batchNo === batchNo) {
                  return { ...batch, quantity: Math.max(0, batch.quantity - quantity) };
                }
                return batch;
              });

              const totalQuantity = updatedBatches.reduce((sum, b) => sum + b.quantity, 0);
              const expire30Quantity = updatedBatches.filter(b => b.daysToExpire <= 30).reduce((sum, b) => sum + b.quantity, 0);
              const expire60Quantity = updatedBatches.filter(b => b.daysToExpire > 30 && b.daysToExpire <= 60).reduce((sum, b) => sum + b.quantity, 0);
              const expire90Quantity = updatedBatches.filter(b => b.daysToExpire > 60 && b.daysToExpire <= 90).reduce((sum, b) => sum + b.quantity, 0);

              return {
                ...brandInv,
                totalQuantity,
                expire30Quantity,
                expire60Quantity,
                expire90Quantity,
                batches: updatedBatches,
              };
            }
            return brandInv;
          });

          const totalQuantity = updatedBrandInventory.reduce((sum, b) => sum + b.totalQuantity, 0);
          const expire30Quantity = updatedBrandInventory.reduce((sum, b) => sum + b.expire30Quantity, 0);
          const expire60Quantity = updatedBrandInventory.reduce((sum, b) => sum + b.expire60Quantity, 0);
          const expire90Quantity = updatedBrandInventory.reduce((sum, b) => sum + b.expire90Quantity, 0);

          return {
            ...inv,
            totalQuantity,
            expire30Quantity,
            expire60Quantity,
            expire90Quantity,
            brandInventory: updatedBrandInventory,
          };
        }

        if (inv.storeId === toStoreId) {
          const existingBrandInv = inv.brandInventory.find((b) => b.brandId === brandId);

          let updatedBrandInventory;
          if (existingBrandInv) {
            updatedBrandInventory = inv.brandInventory.map((brandInv) => {
              if (brandInv.brandId === brandId) {
                const existingBatch = brandInv.batches.find((b) => b.batchNo === batchNo);
                let updatedBatches;

                if (existingBatch) {
                  updatedBatches = brandInv.batches.map((batch) => {
                    if (batch.batchNo === batchNo) {
                      return { ...batch, quantity: batch.quantity + quantity };
                    }
                    return batch;
                  });
                } else {
                  const fromStore = state.stores.find((s) => s.id === fromStoreId);
                  const newBatch = {
                    id: `batch-${toStoreId}-${brandId}-${Date.now()}`,
                    batchNo,
                    brandId,
                    brandName: brandInv.brandName,
                    quantity,
                    expireDate: '',
                    daysToExpire: 0,
                    inDate: dayjs().format('YYYY-MM-DD'),
                    storeId: toStoreId,
                    storeName: inv.storeName,
                  };

                  const fromStoreInv = state.storeInventories.find((s) => s.id === fromStoreId);
                  const fromBrandInv = fromStoreInv?.brandInventory.find((b) => b.brandId === brandId);
                  const fromBatch = fromBrandInv?.batches.find((b) => b.batchNo === batchNo);

                  if (fromBatch) {
                    newBatch.expireDate = fromBatch.expireDate;
                    newBatch.daysToExpire = fromBatch.daysToExpire;
                  }

                  updatedBatches = [...brandInv.batches, newBatch];
                }

                const totalQuantity = updatedBatches.reduce((sum, b) => sum + b.quantity, 0);
                const expire30Quantity = updatedBatches.filter(b => b.daysToExpire <= 30).reduce((sum, b) => sum + b.quantity, 0);
                const expire60Quantity = updatedBatches.filter(b => b.daysToExpire > 30 && b.daysToExpire <= 60).reduce((sum, b) => sum + b.quantity, 0);
                const expire90Quantity = updatedBatches.filter(b => b.daysToExpire > 60 && b.daysToExpire <= 90).reduce((sum, b) => sum + b.quantity, 0);

                return {
                  ...brandInv,
                  totalQuantity,
                  expire30Quantity,
                  expire60Quantity,
                  expire90Quantity,
                  batches: updatedBatches,
                };
              }
              return brandInv;
            });
          } else {
            const fromStoreInv = state.storeInventories.find((s) => s.id === fromStoreId);
            const fromBrandInv = fromStoreInv?.brandInventory.find((b) => b.brandId === brandId);
            const fromBatch = fromBrandInv?.batches.find((b) => b.batchNo === batchNo);

            const newBrandInv = {
              brandId,
              brandName: fromBrandInv?.brandName || '',
              spec: fromBrandInv?.spec || '',
              price: fromBrandInv?.price || 0,
              totalQuantity: quantity,
              expire30Quantity: fromBatch && fromBatch.daysToExpire <= 30 ? quantity : 0,
              expire60Quantity: fromBatch && fromBatch.daysToExpire > 30 && fromBatch.daysToExpire <= 60 ? quantity : 0,
              expire90Quantity: fromBatch && fromBatch.daysToExpire > 60 && fromBatch.daysToExpire <= 90 ? quantity : 0,
              monthlyConsumption: 10,
              batches: fromBatch ? [{
                ...fromBatch,
                id: `batch-${toStoreId}-${brandId}-${Date.now()}`,
                storeId: toStoreId,
                storeName: inv.storeName,
                quantity,
                inDate: dayjs().format('YYYY-MM-DD'),
              }] : [],
            };
            updatedBrandInventory = [...inv.brandInventory, newBrandInv];
          }

          const totalQuantity = updatedBrandInventory.reduce((sum, b) => sum + b.totalQuantity, 0);
          const expire30Quantity = updatedBrandInventory.reduce((sum, b) => sum + b.expire30Quantity, 0);
          const expire60Quantity = updatedBrandInventory.reduce((sum, b) => sum + b.expire60Quantity, 0);
          const expire90Quantity = updatedBrandInventory.reduce((sum, b) => sum + b.expire90Quantity, 0);

          return {
            ...inv,
            totalQuantity,
            expire30Quantity,
            expire60Quantity,
            expire90Quantity,
            brandInventory: updatedBrandInventory,
          };
        }

        return inv;
      });

      return { storeInventories: updatedInventories };
    });

    console.log('[Inventory] Updated after transfer:', {
      fromStoreId,
      toStoreId,
      brandId,
      batchNo,
      quantity,
    });
  },

  completeOutbound: (id, coldPackPhoto, scanCodes) => {
    const state = get();
    const application = state.transferApplications.find((app) => app.id === id);

    if (!application) return;

    const inboundTask: LogisticsTask = {
      applicationId: application.id,
      applicationNo: application.applicationNo,
      type: 'inbound',
      status: 'pending',
      fromStoreName: application.fromStoreName,
      toStoreName: application.toStoreName,
      brandName: application.brandName,
      spec: application.spec,
      batchNo: application.batchNo,
      quantity: application.quantity,
      expireDate: application.expireDate,
    };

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
      logisticsTasks: [
        inboundTask,
        ...state.logisticsTasks.filter((task) => task.applicationId !== id),
      ],
    }));

    console.log('[Logistics] Outbound completed, inbound task created:', {
      id,
      scanCodesCount: scanCodes.length,
      inboundTaskId: inboundTask.applicationId,
    });
  },

  addReviewRecord: (application) => {
    const reviewRecord: ReviewRecord = {
      id: `r${Date.now()}`,
      applicationId: application.id,
      applicationNo: application.applicationNo,
      fromStoreName: application.fromStoreName,
      toStoreName: application.toStoreName,
      brandName: application.brandName,
      spec: application.spec,
      quantity: application.actualQuantity || application.quantity,
      unitPrice: application.unitPrice,
      totalAmount: application.totalAmount,
      savedAmount: application.savedAmount || 0,
      expireDate: application.expireDate,
      daysToExpireAtTransfer: application.daysToExpire || 0,
      completeTime: application.completeTime || new Date().toISOString(),
      transferDuration: application.shippingTime && application.completeTime
        ? Math.round((new Date(application.completeTime).getTime() - new Date(application.shippingTime).getTime()) / (1000 * 60 * 60))
        : 24,
    };

    set((state) => ({
      reviewRecords: [reviewRecord, ...state.reviewRecords],
    }));

    console.log('[Review] Record added:', {
      id: reviewRecord.id,
      savedAmount: reviewRecord.savedAmount,
    });
  },

  updateWeeklyStats: (application) => {
    set((state) => {
      const savedAmount = application.savedAmount || 0;
      const quantity = application.actualQuantity || application.quantity;

      const updatedTopBrands = state.weeklyStats.topTransferBrands.map((b) => {
        if (b.brandName === application.brandName) {
          return {
            ...b,
            quantity: b.quantity + quantity,
            savedAmount: b.savedAmount + savedAmount,
          };
        }
        return b;
      });

      const brandExists = updatedTopBrands.some((b) => b.brandName === application.brandName);
      if (!brandExists && updatedTopBrands.length < 5) {
        updatedTopBrands.push({
          brandName: application.brandName,
          quantity,
          savedAmount,
        });
      }
      updatedTopBrands.sort((a, b) => b.quantity - a.quantity);

      return {
        weeklyStats: {
          ...state.weeklyStats,
          totalTransferCount: state.weeklyStats.totalTransferCount + 1,
          totalTransferQuantity: state.weeklyStats.totalTransferQuantity + quantity,
          totalSavedAmount: state.weeklyStats.totalSavedAmount + savedAmount,
          topTransferBrands: updatedTopBrands.slice(0, 5),
        },
      };
    });

    console.log('[WeeklyStats] Updated:', {
      brand: application.brandName,
      quantity: application.quantity,
      savedAmount: application.savedAmount,
    });
  },

  completeInbound: (id, actualQuantity, abnormal) => {
    const state = get();
    const application = state.transferApplications.find((app) => app.id === id);

    if (!application) return;

    const shortageQuantity = abnormal ? abnormal.quantity : 0;
    const isNormal = !abnormal || shortageQuantity === 0;
    const savedAmount = isNormal
      ? application.totalAmount
      : application.totalAmount - shortageQuantity * application.unitPrice;

    const updatedApplication: TransferApplication = {
      ...application,
      status: isNormal ? 'completed' : 'abnormal',
      deliveryTime: new Date().toISOString(),
      deliveryBy: state.currentUser.name,
      actualQuantity,
      shortageQuantity,
      abnormalReason: abnormal?.description,
      responsibilityConfirmed: isNormal,
      savedAmount,
      completeTime: isNormal ? new Date().toISOString() : undefined,
    };

    if (isNormal) {
      get().updateInventoryAfterTransfer(
        application.fromStoreId,
        application.toStoreId,
        application.brandId,
        application.batchNo,
        actualQuantity
      );
      get().addReviewRecord(updatedApplication);
      get().updateWeeklyStats(updatedApplication);
    }

    let newAbnormalRecords = state.abnormalRecords;
    if (abnormal && shortageQuantity > 0) {
      const newRecord: AbnormalRecord = {
        id: `ab${Date.now()}`,
        applicationId: id,
        applicationNo: application.applicationNo,
        type: 'shortage',
        quantity: shortageQuantity,
        description: abnormal.description,
        reportedBy: state.currentUser.name,
        reportTime: new Date().toISOString(),
        status: 'pending',
      };
      newAbnormalRecords = [newRecord, ...state.abnormalRecords];
    }

    set((state) => ({
      transferApplications: state.transferApplications.map((app) =>
        app.id === id ? updatedApplication : app
      ),
      logisticsTasks: state.logisticsTasks.filter((task) => task.applicationId !== id),
      abnormalRecords: newAbnormalRecords,
    }));

    console.log('[Logistics] Inbound completed:', {
      id,
      actualQuantity,
      isNormal,
      savedAmount,
    });
  },

  confirmResponsibility: (id, party, comment) => {
    const state = get();
    const abnormalRecord = state.abnormalRecords.find((r) => r.id === id);

    if (!abnormalRecord) return;

    const application = state.transferApplications.find(
      (app) => app.id === abnormalRecord.applicationId
    );

    if (!application) return;

    const actualQuantity = application.actualQuantity || application.quantity - abnormalRecord.quantity;
    const savedAmount = actualQuantity * application.unitPrice;

    const completedApplication: TransferApplication = {
      ...application,
      responsibilityConfirmed: true,
      responsibilityParty: party,
      status: 'completed',
      completeTime: new Date().toISOString(),
      savedAmount,
      actualQuantity,
    };

    get().updateInventoryAfterTransfer(
      application.fromStoreId,
      application.toStoreId,
      application.brandId,
      application.batchNo,
      actualQuantity
    );
    get().addReviewRecord(completedApplication);
    get().updateWeeklyStats(completedApplication);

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
        app.id === abnormalRecord.applicationId ? completedApplication : app
      ),
    }));

    console.log('[Abnormal] Responsibility confirmed, record added to review:', {
      id,
      party,
      savedAmount,
    });
  },
}));
