import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, ScrollView, Button, Input, PullDownRefresh } from '@tarojs/components';
import classnames from 'classnames';
import styles from './index.module.scss';
import { useAppStore } from '@/store';
import type { TransferSuggestion, InventoryBatch } from '@/types';
import {
  formatMoney,
  getPriorityText,
  getPriorityClass,
  getExpireTagClass,
  getExpireTagText,
  formatDate,
  showToast,
  showModal,
} from '@/utils';

const TransferSuggestPage: React.FC = () => {
  const {
    transferSuggestions,
    storeInventories,
    currentUser,
    brands,
    submitTransferApplication,
  } = useAppStore();

  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedSuggestion, setSelectedSuggestion] = useState<TransferSuggestion | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<InventoryBatch | null>(null);
  const [applyQuantity, setApplyQuantity] = useState(0);
  const [applyReason, setApplyReason] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const filteredSuggestions = useMemo(() => {
    if (priorityFilter === 'all') return transferSuggestions;
    return transferSuggestions.filter((s) => s.priority === priorityFilter);
  }, [priorityFilter, transferSuggestions]);

  const summary = useMemo(() => {
    const totalCount = transferSuggestions.length;
    const highPriorityCount = transferSuggestions.filter((s) => s.priority === 'high').length;
    const totalSavings = transferSuggestions.reduce((sum, s) => sum + s.estimatedSavings, 0);

    return {
      totalCount,
      highPriorityCount,
      totalSavings,
    };
  }, [transferSuggestions]);

  const availableBatches = useMemo(() => {
    if (!selectedSuggestion) return [];
    const storeInventory = storeInventories.find(
      (s) => s.storeId === selectedSuggestion.fromStoreId
    );
    if (!storeInventory) return [];
    const brandInventory = storeInventory.brandInventory.find(
      (b) => b.brandId === selectedSuggestion.brandId
    );
    return brandInventory?.batches || [];
  }, [selectedSuggestion, storeInventories]);

  const selectedBrandPrice = useMemo(() => {
    if (!selectedSuggestion) return 0;
    const brand = brands.find((b) => b.id === selectedSuggestion.brandId);
    return brand?.price || 0;
  }, [selectedSuggestion, brands]);

  const estimatedTotalAmount = useMemo(() => {
    return applyQuantity * selectedBrandPrice;
  }, [applyQuantity, selectedBrandPrice]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    console.log('[TransferSuggest] Pull to refresh');
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setRefreshing(false);
    showToast('刷新成功', 'success');
  }, []);

  const openApplyModal = (suggestion: TransferSuggestion) => {
    setSelectedSuggestion(suggestion);
    setSelectedBatch(null);
    setApplyQuantity(suggestion.suggestedQuantity);
    setApplyReason('');
    setShowApplyModal(true);
    console.log('[TransferSuggest] Open apply modal:', suggestion.id);
  };

  const closeApplyModal = () => {
    setShowApplyModal(false);
    setSelectedSuggestion(null);
    setSelectedBatch(null);
  };

  const handleBatchSelect = (batch: InventoryBatch) => {
    setSelectedBatch(batch);
    if (applyQuantity > batch.quantity) {
      setApplyQuantity(batch.quantity);
    }
    console.log('[TransferSuggest] Batch selected:', batch.batchNo);
  };

  const adjustQuantity = (delta: number) => {
    if (!selectedSuggestion) return;
    const maxQty = selectedBatch
      ? Math.min(selectedBatch.quantity, selectedSuggestion.maxTransferQuantity)
      : selectedSuggestion.maxTransferQuantity;
    const minQty = selectedSuggestion.minReceiveQuantity;
    const newQty = Math.min(maxQty, Math.max(minQty, applyQuantity + delta));
    setApplyQuantity(newQty);
  };

  const maxAllowedQuantity = useMemo(() => {
    if (!selectedSuggestion) return 0;
    if (!selectedBatch) return selectedSuggestion.maxTransferQuantity;
    return Math.min(selectedBatch.quantity, selectedSuggestion.maxTransferQuantity);
  }, [selectedSuggestion, selectedBatch]);

  const handleSubmit = async () => {
    if (!selectedSuggestion || !selectedBatch) {
      showToast('请选择批号', 'none');
      return;
    }

    if (applyQuantity <= 0) {
      showToast('请输入有效数量', 'none');
      return;
    }

    if (applyQuantity > selectedBatch.quantity) {
      showToast(`不能超过该批号库存(${selectedBatch.quantity}支)`, 'none');
      return;
    }

    if (applyQuantity > selectedSuggestion.maxTransferQuantity) {
      showToast(`不能超过最大可调出数量(${selectedSuggestion.maxTransferQuantity}支)`, 'none');
      return;
    }

    if (applyQuantity < selectedSuggestion.minReceiveQuantity) {
      showToast(`不能少于最小调入数量(${selectedSuggestion.minReceiveQuantity}支)`, 'none');
      return;
    }

    if (!applyReason.trim()) {
      showToast('请填写调拨原因', 'none');
      return;
    }

    const confirmed = await showModal(
      '确认提交',
      `确认提交调拨申请？\n${selectedSuggestion.brandName} ${selectedSuggestion.spec}\n数量：${applyQuantity}支\n单价：${formatMoney(selectedBrandPrice)}\n预计金额：${formatMoney(estimatedTotalAmount)}\n批号：${selectedBatch.batchNo}`
    );

    if (!confirmed) return;

    submitTransferApplication({
      fromStoreId: selectedSuggestion.fromStoreId,
      fromStoreName: selectedSuggestion.fromStoreName,
      toStoreId: selectedSuggestion.toStoreId,
      toStoreName: selectedSuggestion.toStoreName,
      brandId: selectedSuggestion.brandId,
      brandName: selectedSuggestion.brandName,
      spec: selectedSuggestion.spec,
      batchNo: selectedBatch.batchNo,
      quantity: applyQuantity,
      unitPrice: selectedBrandPrice,
      reason: applyReason,
      expireDate: selectedBatch.expireDate,
      daysToExpire: selectedBatch.daysToExpire,
      applyBy: currentUser.name,
    });

    showToast('申请提交成功', 'success');
    closeApplyModal();
    console.log('[TransferSuggest] Application submitted');
  };

  const filterButtons = [
    { key: 'all', label: '全部' },
    { key: 'high', label: '高优先' },
    { key: 'medium', label: '中优先' },
    { key: 'low', label: '低优先' },
  ];

  return (
    <View className={styles.pageContainer}>
      <PullDownRefresh onRefresh={handleRefresh} refreshing={refreshing}>
        <View className={styles.header}>
          <Text className={styles.pageTitle}>调拨建议</Text>
          <Text className={styles.pageSubtitle}>智能匹配供需，优化库存周转</Text>

          <View className={styles.statsRow}>
            <View className={styles.statItem}>
              <Text className={styles.statValue}>{summary.totalCount}</Text>
              <Text className={styles.statLabel}>建议调拨</Text>
            </View>
            <View className={styles.statItem}>
              <Text className={styles.statValue}>{summary.highPriorityCount}</Text>
              <Text className={styles.statLabel}>高优先级</Text>
            </View>
            <View className={styles.statItem}>
              <Text className={styles.statValue}>{formatMoney(summary.totalSavings)}</Text>
              <Text className={styles.statLabel}>预计节省</Text>
            </View>
          </View>
        </View>

        <View className={styles.filterSection}>
          <View className={styles.filterRow}>
            {filterButtons.map((btn) => (
              <Button
                key={btn.key}
                className={classnames(styles.filterBtn, {
                  [styles.active]: priorityFilter === btn.key,
                })}
                onClick={() => setPriorityFilter(btn.key)}
              >
                {btn.label}
              </Button>
            ))}
          </View>
        </View>

        <ScrollView className={styles.content} scrollY>
          {filteredSuggestions.length === 0 ? (
            <View className={styles.emptyState}>
              <Text className={styles.emptyText}>暂无调拨建议</Text>
            </View>
          ) : (
            filteredSuggestions.map((suggestion) => (
              <View key={suggestion.id} className={styles.suggestionCard}>
                <View className={styles.cardHeader}>
                  <View className={styles.cardTitleRow}>
                    <View className={styles.brandInfo}>
                      <Text className={styles.brandName}>{suggestion.brandName}</Text>
                      <Text className={styles.brandSpec}>{suggestion.spec}</Text>
                    </View>
                    <Text
                      className={classnames(styles.priorityTag, getPriorityClass(suggestion.priority))}
                    >
                      {getPriorityText(suggestion.priority)}
                    </Text>
                  </View>

                  <View className={styles.transferRoute}>
                    <View className={styles.storeNode}>
                      <Text className={styles.storeLabel}>调出门店</Text>
                      <Text className={styles.storeName}>{suggestion.fromStoreName}</Text>
                      <Text className={styles.storeCity}>{suggestion.fromCity}</Text>
                    </View>
                    <View>
                      <Text className={styles.transferArrow}>→</Text>
                      <Text className={styles.distanceInfo}>{suggestion.distance}km</Text>
                    </View>
                    <View className={styles.storeNode}>
                      <Text className={styles.storeLabel}>调入门店</Text>
                      <Text className={styles.storeName}>{suggestion.toStoreName}</Text>
                      <Text className={styles.storeCity}>{suggestion.toCity}</Text>
                    </View>
                  </View>
                </View>

                <View className={styles.cardBody}>
                  <View className={styles.savingsRow}>
                    <Text className={styles.savingsLabel}>预计避免报损</Text>
                    <Text className={styles.savingsAmount}>{formatMoney(suggestion.estimatedSavings)}</Text>
                  </View>

                  <View className={styles.quantityRow}>
                    <View className={styles.quantityItem}>
                      <Text className={styles.quantityValue}>{suggestion.maxTransferQuantity}</Text>
                      <Text className={styles.quantityLabel}>最大可调出</Text>
                    </View>
                    <View className={styles.quantityItem}>
                      <Text className={styles.quantityValue}>{suggestion.suggestedQuantity}</Text>
                      <Text className={styles.quantityLabel}>建议调拨</Text>
                    </View>
                    <View className={styles.quantityItem}>
                      <Text className={styles.quantityValue}>{suggestion.minReceiveQuantity}</Text>
                      <Text className={styles.quantityLabel}>最小需调入</Text>
                    </View>
                  </View>

                  <View className={styles.compareSection}>
                    <Text className={styles.compareTitle}>供需对比分析</Text>
                    <View className={styles.compareRow}>
                      <Text className={styles.compareLabel}>月消耗量</Text>
                      <Text className={styles.compareFrom}>{suggestion.fromMonthlyConsumption}支</Text>
                      <Text className={styles.compareArrow}>→</Text>
                      <Text className={styles.compareTo}>{suggestion.toMonthlyConsumption}支</Text>
                    </View>
                    <View className={styles.compareRow}>
                      <Text className={styles.compareLabel}>库存周转</Text>
                      <Text className={styles.compareFrom}>{suggestion.fromStockDays}天</Text>
                      <Text className={styles.compareArrow}>→</Text>
                      <Text className={styles.compareTo}>{suggestion.toStockDays}天</Text>
                    </View>
                  </View>
                </View>

                <View className={styles.cardFooter}>
                  <Button
                    className={classnames(styles.footerBtn, styles.secondary)}
                    onClick={() => console.log('[TransferSuggest] View detail:', suggestion.id)}
                  >
                    查看详情
                  </Button>
                  <Button
                    className={classnames(styles.footerBtn, styles.primary)}
                    onClick={() => openApplyModal(suggestion)}
                  >
                    发起申请
                  </Button>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </PullDownRefresh>

      {showApplyModal && selectedSuggestion && (
        <View className={styles.applyModal} onClick={closeApplyModal}>
          <View className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <View className={styles.modalHeader}>
              <Text className={styles.modalTitle}>提交调拨申请</Text>
              <Button className={styles.closeBtn} onClick={closeApplyModal}>
                ×
              </Button>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>调拨商品</Text>
              <View className={styles.formValue}>
                {selectedSuggestion.brandName} {selectedSuggestion.spec}
              </View>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>调拨方向</Text>
              <View className={styles.formValue}>
                {selectedSuggestion.fromStoreName} → {selectedSuggestion.toStoreName}
              </View>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>选择批号</Text>
              <ScrollView className={styles.batchList} scrollY>
                {availableBatches.map((batch) => (
                  <View
                    key={batch.id}
                    className={classnames(styles.batchItem, {
                      [styles.selected]: selectedBatch?.id === batch.id,
                    })}
                    onClick={() => handleBatchSelect(batch)}
                  >
                    <View
                      className={classnames(styles.batchRadio, {
                        [styles.selected]: selectedBatch?.id === batch.id,
                      })}
                    >
                      {selectedBatch?.id === batch.id && <View className={styles.batchRadioInner} />}
                    </View>
                    <View className={styles.batchInfo}>
                      <Text className={styles.batchNo}>批号: {batch.batchNo}</Text>
                      <View className={styles.batchMeta}>
                        <Text className={styles.batchMetaItem}>
                          库存 {batch.quantity}支
                        </Text>
                        <Text
                          className={classnames('tag', getExpireTagClass(batch.daysToExpire))}
                        >
                          {getExpireTagText(batch.daysToExpire)}
                        </Text>
                        <Text className={styles.batchMetaItem}>
                          {formatDate(batch.expireDate)}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>调拨数量</Text>
              <View className={styles.quantitySelector}>
                <Button
                  className={styles.quantityBtn}
                  onClick={() => adjustQuantity(-1)}
                  disabled={applyQuantity <= selectedSuggestion.minReceiveQuantity}
                >
                  -
                </Button>
                <Input
                  className={styles.quantityInput}
                  type='number'
                  value={String(applyQuantity)}
                  onInput={(e) => {
                    const val = Math.min(maxAllowedQuantity, Math.max(selectedSuggestion.minReceiveQuantity, Number(e.detail.value) || 0));
                    setApplyQuantity(val);
                  }}
                />
                <Button
                  className={styles.quantityBtn}
                  onClick={() => adjustQuantity(1)}
                  disabled={applyQuantity >= maxAllowedQuantity}
                >
                  +
                </Button>
              </View>
              <Text className={styles.quantityHint}>
                建议 {selectedSuggestion.suggestedQuantity} 支，范围 {selectedSuggestion.minReceiveQuantity}~
                {selectedSuggestion.maxTransferQuantity} 支
                {selectedBatch && `，该批号库存 ${selectedBatch.quantity} 支`}
              </Text>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>价格明细</Text>
              <View style={{ display: 'flex', justifyContent: 'space-between', padding: '16rpx 0' }}>
                <Text style={{ fontSize: 28, color: '#595959' }}>单价</Text>
                <Text style={{ fontSize: 28, color: '#262626', fontWeight: 500 }}>
                  {formatMoney(selectedBrandPrice)}/支
                </Text>
              </View>
              <View style={{ display: 'flex', justifyContent: 'space-between', padding: '16rpx 0', borderTop: '1rpx solid #f0f0f0' }}>
                <Text style={{ fontSize: 28, color: '#595959' }}>预计金额</Text>
                <Text style={{ fontSize: 32, color: '#d48806', fontWeight: 600 }}>
                  {formatMoney(estimatedTotalAmount)}
                </Text>
              </View>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>调拨原因</Text>
              <Input
                className={styles.reasonInput}
                type='textarea'
                placeholder='请输入调拨原因...'
                value={applyReason}
                onInput={(e) => setApplyReason(e.detail.value)}
                maxlength={200}
              />
            </View>

            <View className={styles.modalActions}>
              <Button className={classnames(styles.modalBtn, styles.cancel)} onClick={closeApplyModal}>
                取消
              </Button>
              <Button className={classnames(styles.modalBtn, styles.confirm)} onClick={handleSubmit}>
                提交申请
              </Button>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

export default TransferSuggestPage;
