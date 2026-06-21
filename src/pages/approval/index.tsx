import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, ScrollView, Button, Input, PullDownRefresh } from '@tarojs/components';
import classnames from 'classnames';
import styles from './index.module.scss';
import { useAppStore } from '@/store';
import type { ApprovalItem, TransferApplication } from '@/types';
import {
  formatMoney,
  formatDate,
  formatDateTime,
  getStatusText,
  getStatusClass,
  getExpireTagClass,
  getExpireTagText,
  showToast,
  showModal,
} from '@/utils';

const ApprovalPage: React.FC = () => {
  const {
    approvalItems,
    transferApplications,
    approvalTab,
    setApprovalTab,
    approveApplication,
    rejectApplication,
  } = useAppStore();

  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ApprovalItem | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<TransferApplication | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [approvalComment, setApprovalComment] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const processedApplications = useMemo(() => {
    return transferApplications.filter(
      (app) => app.status !== 'pending' && app.status !== 'approved'
    );
  }, [transferApplications]);

  const summary = useMemo(() => {
    const pendingCount = approvalItems.length;
    const processedCount = processedApplications.length;
    const totalValue = approvalItems.reduce((sum, item) => sum + item.estimatedSavings, 0);

    return {
      pendingCount,
      processedCount,
      totalValue,
    };
  }, [approvalItems, processedApplications]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    console.log('[Approval] Pull to refresh');
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setRefreshing(false);
    showToast('刷新成功', 'success');
  }, []);

  const openApproveModal = (item: ApprovalItem) => {
    setSelectedItem(item);
    setApprovalComment('');
    setShowApproveModal(true);
    console.log('[Approval] Open approve modal:', item.applicationId);
  };

  const openRejectModal = (item: ApprovalItem) => {
    setSelectedItem(item);
    setRejectReason('');
    setShowRejectModal(true);
    console.log('[Approval] Open reject modal:', item.applicationId);
  };

  const openDetailModal = (application: TransferApplication) => {
    setSelectedApplication(application);
    setShowDetailModal(true);
    console.log('[Approval] Open detail modal:', application.id);
  };

  const closeModals = () => {
    setShowApproveModal(false);
    setShowRejectModal(false);
    setShowDetailModal(false);
    setSelectedItem(null);
    setSelectedApplication(null);
  };

  const handleApprove = async () => {
    if (!selectedItem) return;

    const confirmed = await showModal(
      '确认通过',
      `确认通过该调拨申请？\n${selectedItem.brandName}\n数量：${selectedItem.quantity}支\n预计节省：${formatMoney(selectedItem.estimatedSavings)}`
    );

    if (!confirmed) return;

    approveApplication(selectedItem.applicationId, approvalComment);
    showToast('审批通过', 'success');
    closeModals();
    console.log('[Approval] Application approved:', selectedItem.applicationId);
  };

  const handleReject = async () => {
    if (!selectedItem) return;

    if (!rejectReason.trim()) {
      showToast('请填写驳回原因', 'none');
      return;
    }

    const confirmed = await showModal('确认驳回', '确认驳回该调拨申请？');

    if (!confirmed) return;

    rejectApplication(selectedItem.applicationId, rejectReason);
    showToast('已驳回', 'success');
    closeModals();
    console.log('[Approval] Application rejected:', selectedItem.applicationId);
  };

  const getTimeline = (app: TransferApplication) => {
    const timeline = [];

    timeline.push({
      title: `申请提交 · ${app.applyBy}`,
      time: formatDateTime(app.applyTime),
      status: 'completed',
    });

    if (app.approveTime) {
      timeline.push({
        title: `${app.status === 'rejected' ? '申请驳回' : '审批通过'} · ${app.approveBy}`,
        time: formatDateTime(app.approveTime),
        status: 'completed',
        comment: app.approveComment,
      });
    }

    if (app.shippingTime) {
      timeline.push({
        title: `出库发货 · ${app.shippingBy}`,
        time: formatDateTime(app.shippingTime),
        status: 'completed',
      });
    }

    if (app.deliveryTime) {
      timeline.push({
        title: `验收入库 · ${app.deliveryBy}`,
        time: formatDateTime(app.deliveryTime),
        status: 'completed',
        actualQty: app.actualQuantity,
        shortageQty: app.shortageQuantity,
      });
    }

    if (app.completeTime) {
      timeline.push({
        title: '调拨完成',
        time: formatDateTime(app.completeTime),
        status: 'completed',
        savedAmount: app.savedAmount,
      });
    }

    if (app.status === 'abnormal' && !app.responsibilityConfirmed) {
      timeline.push({
        title: '异常待处理',
        time: app.abnormalReason || '等待责任确认',
        status: 'pending',
      });
    }

    return timeline;
  };

  const getCompareClass = (value: number, type: string) => {
    if (type === 'expire') {
      if (value <= 30) return 'warning';
      if (value <= 60) return '';
      return 'success';
    }
    if (type === 'distance') {
      if (value <= 10) return 'success';
      if (value <= 20) return '';
      return 'warning';
    }
    if (type === 'appointments') {
      if (value >= 10) return 'success';
      if (value >= 5) return '';
      return 'warning';
    }
    return '';
  };

  return (
    <View className={styles.pageContainer}>
      <PullDownRefresh onRefresh={handleRefresh} refreshing={refreshing}>
        <View className={styles.header}>
          <Text className={styles.pageTitle}>申请审批</Text>
          <Text className={styles.pageSubtitle}>高效审批，优化库存周转</Text>

          <View className={styles.statsRow}>
            <View className={styles.statItem}>
              <Text className={styles.statValue}>{summary.pendingCount}</Text>
              <Text className={styles.statLabel}>待审批</Text>
            </View>
            <View className={styles.statItem}>
              <Text className={styles.statValue}>{summary.processedCount}</Text>
              <Text className={styles.statLabel}>已处理</Text>
            </View>
            <View className={styles.statItem}>
              <Text className={styles.statValue}>{formatMoney(summary.totalValue)}</Text>
              <Text className={styles.statLabel}>待审价值</Text>
            </View>
          </View>
        </View>

        <View className={styles.tabSection}>
          <Button
            className={classnames(styles.tabItem, {
              [styles.active]: approvalTab === 'pending',
            })}
            onClick={() => setApprovalTab('pending')}
          >
            待审批 {summary.pendingCount > 0 && `(${summary.pendingCount})`}
          </Button>
          <Button
            className={classnames(styles.tabItem, {
              [styles.active]: approvalTab === 'processed',
            })}
            onClick={() => setApprovalTab('processed')}
          >
            已处理
          </Button>
        </View>

        <ScrollView className={styles.content} scrollY>
          {approvalTab === 'pending' ? (
            approvalItems.length === 0 ? (
              <View className={styles.emptyState}>
                <Text className={styles.emptyText}>暂无待审批申请</Text>
              </View>
            ) : (
              approvalItems.map((item) => (
                <View key={item.applicationId} className={styles.approvalCard}>
                  <View className={styles.cardHeader}>
                    <View className={styles.cardTitleRow}>
                      <View className={styles.brandInfo}>
                        <Text className={styles.applicationNo}>{item.applicationNo}</Text>
                        <Text className={styles.brandName}>{item.brandName}</Text>
                      </View>
                      <Text
                        className={classnames(styles.statusTag, 'tag', getStatusClass('pending'))}
                      >
                        {getStatusText('pending')}
                      </Text>
                    </View>

                    <View className={styles.transferRoute}>
                      <View className={styles.storeNode}>
                        <Text className={styles.storeLabel}>调出门店</Text>
                        <Text className={styles.storeName}>{item.fromStoreName}</Text>
                      </View>
                      <View>
                        <Text className={styles.transferArrow}>→</Text>
                        <Text className={styles.distanceInfo}>{item.distance}km</Text>
                      </View>
                      <View className={styles.storeNode}>
                        <Text className={styles.storeLabel}>调入门店</Text>
                        <Text className={styles.storeName}>{item.toStoreName}</Text>
                      </View>
                    </View>
                  </View>

                  <View className={styles.cardBody}>
                    <View className={styles.quantityRow}>
                      <View className={styles.quantityItem}>
                        <Text className={styles.quantityValue}>{item.quantity}</Text>
                        <Text className={styles.quantityLabel}>调拨数量(支)</Text>
                      </View>
                      <View className={styles.savingsInfo}>
                        <Text className={styles.savingsLabel}>预计节省</Text>
                        <Text className={styles.savingsAmount}>{formatMoney(item.estimatedSavings)}</Text>
                      </View>
                    </View>

                    <View className={styles.compareSection}>
                      <Text className={styles.compareTitle}>审批参考维度</Text>
                      <View className={styles.compareRow}>
                        <Text className={styles.compareLabel}>效期</Text>
                        <Text
                          className={classnames(
                            styles.compareValue,
                            styles[getCompareClass(item.daysToExpire, 'expire')]
                          )}
                        >
                          {getExpireTagText(item.daysToExpire)}
                        </Text>
                      </View>
                      <View className={styles.compareRow}>
                        <Text className={styles.compareLabel}>运输距离</Text>
                        <Text
                          className={classnames(
                            styles.compareValue,
                            styles[getCompareClass(item.distance, 'distance')]
                          )}
                        >
                          {item.distance} km
                        </Text>
                      </View>
                      <View className={styles.compareRow}>
                        <Text className={styles.compareLabel}>预约量</Text>
                        <Text
                          className={classnames(
                            styles.compareValue,
                            styles[getCompareClass(item.toStoreAppointments, 'appointments')]
                          )}
                        >
                          {item.toStoreAppointments} 个预约
                        </Text>
                      </View>
                    </View>

                    <View className={styles.reasonSection}>
                      <Text className={styles.reasonLabel}>调拨原因</Text>
                      <Text className={styles.reasonText}>{item.reason}</Text>
                      <View className={styles.applyInfo}>
                        <Text>申请人: {item.applyBy}</Text>
                        <Text>{formatDateTime(item.applyTime)}</Text>
                      </View>
                    </View>
                  </View>

                  <View className={styles.cardFooter}>
                    <Button
                      className={classnames(styles.footerBtn, styles.reject)}
                      onClick={() => openRejectModal(item)}
                    >
                      驳回
                    </Button>
                    <Button
                      className={classnames(styles.footerBtn, styles.approve)}
                      onClick={() => openApproveModal(item)}
                    >
                      通过
                    </Button>
                  </View>
                </View>
              ))
            )
          ) : processedApplications.length === 0 ? (
            <View className={styles.emptyState}>
              <Text className={styles.emptyText}>暂无已处理记录</Text>
            </View>
          ) : (
            processedApplications.map((app) => (
              <View key={app.id} className={styles.approvalCard}>
                <View className={styles.cardHeader}>
                  <View className={styles.cardTitleRow}>
                    <View className={styles.brandInfo}>
                      <Text className={styles.applicationNo}>{app.applicationNo}</Text>
                      <Text className={styles.brandName}>
                        {app.brandName} {app.spec}
                      </Text>
                      <Text className={styles.brandSpec}>
                        数量: {app.quantity}支 | 批号: {app.batchNo}
                      </Text>
                    </View>
                    <Text
                      className={classnames(styles.statusTag, 'tag', getStatusClass(app.status))}
                    >
                      {getStatusText(app.status)}
                    </Text>
                  </View>

                  <View className={styles.transferRoute}>
                    <View className={styles.storeNode}>
                      <Text className={styles.storeLabel}>调出门店</Text>
                      <Text className={styles.storeName}>{app.fromStoreName}</Text>
                    </View>
                    <View>
                      <Text className={styles.transferArrow}>→</Text>
                    </View>
                    <View className={styles.storeNode}>
                      <Text className={styles.storeLabel}>调入门店</Text>
                      <Text className={styles.storeName}>{app.toStoreName}</Text>
                    </View>
                  </View>
                </View>

                <View className={styles.cardBody}>
                  <View className={styles.quantityRow}>
                    <View className={styles.quantityItem}>
                      <Text className={styles.quantityValue}>{app.quantity}</Text>
                      <Text className={styles.quantityLabel}>调拨数量(支)</Text>
                    </View>
                    <View className={styles.savingsInfo}>
                      <Text className={styles.savingsLabel}>
                        {app.status === 'completed' ? '实际节省' : '预计节省'}
                      </Text>
                      <Text className={styles.savingsAmount}>
                        {formatMoney(app.savedAmount || app.totalAmount)}
                      </Text>
                    </View>
                  </View>

                  {app.approveComment && (
                    <View className={styles.processedInfo}>
                      <View className={styles.processedRow}>
                        <Text className={styles.processedLabel}>审批意见</Text>
                        <Text className={styles.processedValue}>{app.approveComment}</Text>
                      </View>
                      <View className={styles.processedRow}>
                        <Text className={styles.processedLabel}>审批人</Text>
                        <Text className={styles.processedValue}>{app.approveBy}</Text>
                      </View>
                      <View className={styles.processedRow}>
                        <Text className={styles.processedLabel}>审批时间</Text>
                        <Text className={styles.processedValue}>
                          {app.approveTime && formatDateTime(app.approveTime)}
                        </Text>
                      </View>
                    </View>
                  )}

                  <View className={styles.timeline}>
                    {getTimeline(app).map((item, index) => (
                      <View key={index} className={styles.timelineItem}>
                        <View
                          className={classnames(styles.timelineDot, styles[item.status])}
                        />
                        <View className={styles.timelineContent}>
                          <Text className={styles.timelineTitle}>{item.title}</Text>
                          <Text className={styles.timelineTime}>{item.time}</Text>
                          {item.comment && (
                            <Text className={styles.timelineTime}>备注: {item.comment}</Text>
                          )}
                          {item.savedAmount && (
                            <Text className={styles.timelineTime}>
                              避免报损: {formatMoney(item.savedAmount)}
                            </Text>
                          )}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>

                <View className={styles.cardFooter}>
                  <Button
                    className={classnames(styles.footerBtn, styles.detail)}
                    onClick={() => openDetailModal(app)}
                  >
                    查看详情
                  </Button>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </PullDownRefresh>

      {showApproveModal && selectedItem && (
        <View className={styles.approvalModal} onClick={closeModals}>
          <View className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <View className={styles.modalHeader}>
              <Text className={styles.modalTitle}>审批通过</Text>
              <Button className={styles.closeBtn} onClick={closeModals}>
                ×
              </Button>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>申请信息</Text>
              <View className={styles.formValue}>
                {selectedItem.brandName} · {selectedItem.quantity}支
              </View>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>预计节省</Text>
              <View className={styles.formValue} style={{ color: '#52c41a', fontWeight: 600 }}>
                {formatMoney(selectedItem.estimatedSavings)}
              </View>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>审批意见(选填)</Text>
              <Input
                className={styles.commentInput}
                type='textarea'
                placeholder='请输入审批意见...'
                value={approvalComment}
                onInput={(e) => setApprovalComment(e.detail.value)}
                maxlength={200}
              />
            </View>

            <View className={styles.modalActions}>
              <Button className={classnames(styles.modalBtn, styles.cancel)} onClick={closeModals}>
                取消
              </Button>
              <Button className={classnames(styles.modalBtn, styles.approve)} onClick={handleApprove}>
                确认通过
              </Button>
            </View>
          </View>
        </View>
      )}

      {showRejectModal && selectedItem && (
        <View className={styles.approvalModal} onClick={closeModals}>
          <View className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <View className={styles.modalHeader}>
              <Text className={styles.modalTitle}>驳回申请</Text>
              <Button className={styles.closeBtn} onClick={closeModals}>
                ×
              </Button>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>申请信息</Text>
              <View className={styles.formValue}>
                {selectedItem.brandName} · {selectedItem.quantity}支
              </View>
            </View>

            <View className={styles.formSection}>
              <Text className={styles.formLabel}>驳回原因(必填)</Text>
              <Input
                className={styles.commentInput}
                type='textarea'
                placeholder='请输入驳回原因...'
                value={rejectReason}
                onInput={(e) => setRejectReason(e.detail.value)}
                maxlength={200}
              />
            </View>

            <View className={styles.modalActions}>
              <Button className={classnames(styles.modalBtn, styles.cancel)} onClick={closeModals}>
                取消
              </Button>
              <Button className={classnames(styles.modalBtn, styles.reject)} onClick={handleReject}>
                确认驳回
              </Button>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

export default ApprovalPage;
