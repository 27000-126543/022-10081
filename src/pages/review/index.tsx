import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, ScrollView, PullDownRefresh } from '@tarojs/components';
import classnames from 'classnames';
import styles from './index.module.scss';
import { useAppStore } from '@/store';
import type { ReviewRecord, HighRiskStore, WeeklyStats } from '@/types';
import {
  formatMoney,
  formatDate,
  formatDateTime,
  getExpireTagClass,
  getExpireTagText,
  getRiskLevelText,
  getRiskLevelClass,
  showToast,
} from '@/utils';

const ReviewPage: React.FC = () => {
  const {
    reviewRecords,
    highRiskStores,
    weeklyStats,
    reviewTab,
    setReviewTab,
  } = useAppStore();

  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    console.log('[Review] Pull to refresh');
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setRefreshing(false);
    showToast('刷新成功', 'success');
  }, []);

  const summary = useMemo(() => {
    const totalSaved = reviewRecords.reduce((sum, r) => sum + r.savedAmount, 0);
    const totalTransfers = reviewRecords.length;
    const totalQuantity = reviewRecords.reduce((sum, r) => sum + r.quantity, 0);
    const avgDuration =
      totalTransfers > 0
        ? Math.round(reviewRecords.reduce((sum, r) => sum + r.transferDuration, 0) / totalTransfers)
        : 0;

    return {
      totalSaved,
      totalTransfers,
      totalQuantity,
      avgDuration,
    };
  }, [reviewRecords]);

  const maxBrandQuantity = useMemo(() => {
    if (!weeklyStats.topTransferBrands.length) return 1;
    return Math.max(...weeklyStats.topTransferBrands.map((b) => b.quantity));
  }, [weeklyStats]);

  const sortedHighRiskStores = useMemo(() => {
    return [...highRiskStores].sort((a, b) => {
      const levelOrder = { high: 0, medium: 1, low: 2 };
      return levelOrder[a.riskLevel] - levelOrder[b.riskLevel];
    });
  }, [highRiskStores]);

  const renderRecordCard = (record: ReviewRecord) => {
    const daysToExpire = record.daysToExpireAtTransfer;

    return (
      <View key={record.id} className={styles.recordCard}>
        <View className={styles.recordHeader}>
          <View className={styles.recordTitleRow}>
            <Text className={styles.recordNo}>{record.applicationNo}</Text>
            <Text className={styles.savedTag}>+{formatMoney(record.savedAmount)}</Text>
          </View>
          <View className={styles.brandInfo}>
            <Text className={styles.brandName}>{record.brandName}</Text>
            <Text className={styles.brandSpec}>{record.spec}</Text>
          </View>
          <View className={styles.transferRoute}>
            <View className={styles.storeNode}>
              <Text className={styles.storeLabel}>调出门店</Text>
              <Text className={styles.storeName}>{record.fromStoreName}</Text>
            </View>
            <Text className={styles.transferArrow}>→</Text>
            <View className={styles.storeNode}>
              <Text className={styles.storeLabel}>调入门店</Text>
              <Text className={styles.storeName}>{record.toStoreName}</Text>
            </View>
          </View>
        </View>

        <View className={styles.recordBody}>
          <View className={styles.recordInfoGrid}>
            <View className={styles.recordInfoItem}>
              <Text className={styles.recordInfoLabel}>调拨数量</Text>
              <Text className={styles.recordInfoValue}>{record.quantity} 支</Text>
            </View>
            <View className={styles.recordInfoItem}>
              <Text className={styles.recordInfoLabel}>单价</Text>
              <Text className={styles.recordInfoValue}>{formatMoney(record.unitPrice)}</Text>
            </View>
            <View className={styles.recordInfoItem}>
              <Text className={styles.recordInfoLabel}>总金额</Text>
              <Text className={styles.recordInfoValue}>{formatMoney(record.totalAmount)}</Text>
            </View>
            <View className={styles.recordInfoItem}>
              <Text className={styles.recordInfoLabel}>调拨时效</Text>
              <Text className={styles.recordInfoValue}>{record.transferDuration} 小时</Text>
            </View>
            <View className={styles.recordInfoItem}>
              <Text className={styles.recordInfoLabel}>调拨时效期</Text>
              <Text className={styles.recordInfoValue}>
                {formatDate(record.expireDate)}
              </Text>
            </View>
            <View className={styles.recordInfoItem}>
              <Text className={styles.recordInfoLabel}>效期剩余</Text>
              <View>
                <Text className={classnames(styles.expireTag, styles[getExpireTagClass(daysToExpire)])}>
                  {getExpireTagText(daysToExpire)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View className={styles.recordFooter}>
          <Text className={styles.completeTime}>完成时间：{formatDateTime(record.completeTime)}</Text>
          <Text className={styles.savedAmountSmall}>避免报损 {formatMoney(record.savedAmount)}</Text>
        </View>
      </View>
    );
  };

  const renderRiskCard = (store: HighRiskStore) => {
    return (
      <View key={store.storeId} className={styles.riskCard}>
        <View className={styles.riskHeader}>
          <View className={styles.riskStoreInfo}>
            <Text className={styles.riskStoreName}>{store.storeName}</Text>
            <Text className={styles.riskCity}>{store.cityName}</Text>
          </View>
          <Text className={classnames(styles.riskLevelTag, styles[getRiskLevelClass(store.riskLevel)])}>
            {getRiskLevelText(store.riskLevel)}
          </Text>
        </View>

        <View className={styles.riskBody}>
          <View className={styles.riskStatsRow}>
            <View className={styles.riskStatCol}>
              <Text className={classnames(styles.riskStatValue, styles.expire30)}>
                {store.totalExpire30Days}
              </Text>
              <Text className={styles.riskStatLabel}>30天内</Text>
            </View>
            <View className={styles.riskStatCol}>
              <Text className={classnames(styles.riskStatValue, styles.expire60)}>
                {store.totalExpire60Days}
              </Text>
              <Text className={styles.riskStatLabel}>60天内</Text>
            </View>
            <View className={styles.riskStatCol}>
              <Text className={classnames(styles.riskStatValue, styles.expire90)}>
                {store.totalExpire90Days}
              </Text>
              <Text className={styles.riskStatLabel}>90天内</Text>
            </View>
          </View>

          <View className={styles.lossWarning}>
            <Text className={styles.lossText}>
              预计潜在损失：
              <Text className={styles.lossAmount}>{formatMoney(store.estimatedLossAmount)}</Text>
              <Text
                className={classnames(
                  styles.changeIndicator,
                  store.weeklyChange > 0 ? styles.up : styles.down
                )}
              >
                {store.weeklyChange > 0 ? '↑' : '↓'} {Math.abs(store.weeklyChange)}%
              </Text>
            </Text>
          </View>

          <Text className={styles.topBrandsTitle}>高风险品牌</Text>
          {store.topBrands.map((brand) => (
            <View key={brand.brandName} className={styles.brandItem}>
              <Text className={styles.brandItemName}>{brand.brandName}</Text>
              <View className={styles.brandItemExpire}>
                <Text className={classnames(styles.expireMiniTag, styles.expireMiniTag30)}>
                  30天 {brand.expire30Quantity}支
                </Text>
                <Text className={classnames(styles.expireMiniTag, styles.expireMiniTag60)}>
                  60天 {brand.expire60Quantity}支
                </Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderStatsContent = (stats: WeeklyStats) => {
    return (
      <View>
        <View className={styles.statsSummaryCard}>
          <Text className={styles.weekRange}>
            统计周期：{formatDate(stats.weekStart)} ~ {formatDate(stats.weekEnd)}
          </Text>
          <View className={styles.overviewGrid}>
            <View className={styles.overviewItem}>
              <Text className={styles.overviewValue}>{stats.totalTransferCount}</Text>
              <Text className={styles.overviewLabel}>调拨次数</Text>
            </View>
            <View className={styles.overviewItem}>
              <Text className={styles.overviewValue}>{stats.totalTransferQuantity}</Text>
              <Text className={styles.overviewLabel}>调拨支数</Text>
            </View>
            <View className={styles.overviewItem}>
              <Text className={styles.overviewValue}>{formatMoney(stats.totalSavedAmount)}</Text>
              <Text className={styles.overviewLabel}>避免报损</Text>
            </View>
            <View className={styles.overviewItem}>
              <Text className={classnames(styles.overviewValue, stats.abnormalCount > 0 && styles.warn)}>
                {stats.abnormalCount}
              </Text>
              <Text className={styles.overviewLabel}>异常次数</Text>
            </View>
          </View>
        </View>

        <View className={styles.chartSection}>
          <Text className={styles.chartTitle}>调拨品牌 TOP5</Text>
          <View className={styles.barChart}>
            {stats.topTransferBrands.map((brand) => (
              <View key={brand.brandName} className={styles.barItem}>
                <Text className={styles.barLabel}>{brand.brandName}</Text>
                <View className={styles.barTrack}>
                  <View
                    className={styles.barFill}
                    style={{ width: `${(brand.quantity / maxBrandQuantity) * 100}%` }}
                  />
                </View>
                <Text className={styles.barValue}>{brand.quantity}支</Text>
              </View>
            ))}
          </View>
        </View>

        <View className={styles.cityStatsSection}>
          <Text className={styles.chartTitle}>各城市调拨统计</Text>
          <View className={styles.cityTable}>
            <View className={styles.cityTableHead}>
              <View style={{ display: 'flex' }}>
                <Text className={classnames(styles.cityTableCell, styles.head, styles.city)}>城市</Text>
                <Text className={classnames(styles.cityTableCell, styles.head)}>调出</Text>
                <Text className={classnames(styles.cityTableCell, styles.head)}>调入</Text>
                <Text className={classnames(styles.cityTableCell, styles.head)}>节省金额</Text>
              </View>
            </View>
            {stats.cityTransferStats.map((city) => (
              <View key={city.cityName} className={styles.cityTableRow}>
                <View style={{ display: 'flex' }}>
                  <Text className={classnames(styles.cityTableCell, styles.city)}>{city.cityName}</Text>
                  <Text className={styles.cityTableCell}>{city.transferOutCount}</Text>
                  <Text className={styles.cityTableCell}>{city.transferInCount}</Text>
                  <Text className={classnames(styles.cityTableCell, styles.saved)}>
                    {formatMoney(city.savedAmount)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderContent = () => {
    switch (reviewTab) {
      case 'records':
        return reviewRecords.length > 0 ? (
          reviewRecords.map(renderRecordCard)
        ) : (
          <View className={styles.emptyState}>
            <Text style={{ fontSize: 80 }}>📋</Text>
            <Text className={styles.emptyText}>暂无调拨记录</Text>
          </View>
        );
      case 'risk':
        return (
          <View>
            <View className={styles.pushBanner}>
              <Text className={styles.pushTitle}>
                🔔 本周高风险预警
              </Text>
              <Text className={styles.pushDesc}>
                共发现 {sortedHighRiskStores.length} 家高风险门店，
                潜在损失合计 {formatMoney(sortedHighRiskStores.reduce((sum, s) => sum + s.estimatedLossAmount, 0))}。
                建议尽快发起调拨，用存量周转替代盲目采购。
              </Text>
            </View>
            {sortedHighRiskStores.length > 0 ? (
              sortedHighRiskStores.map(renderRiskCard)
            ) : (
              <View className={styles.emptyState}>
                <Text style={{ fontSize: 80 }}>✅</Text>
                <Text className={styles.emptyText}>暂无高风险门店</Text>
              </View>
            )}
          </View>
        );
      case 'stats':
        return renderStatsContent(weeklyStats);
      default:
        return null;
    }
  };

  return (
    <View className={styles.pageContainer}>
      <PullDownRefresh refreshing={refreshing} onRefresh={handleRefresh}>
        <View className={styles.header}>
          <Text className={styles.pageTitle}>结果复盘</Text>
          <Text className={styles.pageSubtitle}>数据驱动 · 降本增效 · 智能决策</Text>
          <View className={styles.statsCard}>
            <View className={styles.totalSaved}>
              <Text className={styles.savedLabel}>累计避免报损</Text>
              <View>
                <Text className={styles.savedAmount}>{formatMoney(summary.totalSaved)}</Text>
                <Text className={styles.savedUnit}>元</Text>
              </View>
            </View>
            <View className={styles.statsGrid}>
              <View className={styles.statCol}>
                <Text className={styles.statValue}>{summary.totalTransfers}</Text>
                <Text className={styles.statLabel}>完成调拨</Text>
              </View>
              <View className={styles.statCol}>
                <Text className={styles.statValue}>{summary.totalQuantity}</Text>
                <Text className={styles.statLabel}>调拨支数</Text>
              </View>
              <View className={styles.statCol}>
                <Text className={styles.statValue}>{summary.avgDuration}h</Text>
                <Text className={styles.statLabel}>平均时效</Text>
              </View>
            </View>
          </View>
        </View>

        <View className={styles.tabSection}>
          <button
            className={classnames(styles.tabItem, reviewTab === 'records' && styles.active)}
            onClick={() => setReviewTab('records')}
          >
            调拨记录
          </button>
          <button
            className={classnames(styles.tabItem, reviewTab === 'risk' && styles.active)}
            onClick={() => setReviewTab('risk')}
          >
            高风险门店
          </button>
          <button
            className={classnames(styles.tabItem, reviewTab === 'stats' && styles.active)}
            onClick={() => setReviewTab('stats')}
          >
            周度统计
          </button>
        </View>

        <ScrollView className={styles.content} scrollY>
          {renderContent()}
        </ScrollView>
      </PullDownRefresh>
    </View>
  );
};

export default ReviewPage;
