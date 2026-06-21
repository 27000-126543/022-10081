import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, ScrollView, Image, Button, PullDownRefresh } from '@tarojs/components';
import Taro from '@tarojs/taro';
import classnames from 'classnames';
import styles from './index.module.scss';
import { useAppStore } from '@/store';
import type { ExpireFilterType, StoreInventory } from '@/types';
import {
  getExpireFilterQuantity,
  getExpireTagClass,
  getExpireTagText,
  formatDate,
  calculateStockDays,
  getStockDaysText,
  getStockDaysClass,
  showToast,
} from '@/utils';

const InventoryMapPage: React.FC = () => {
  const {
    cities,
    storeInventories,
    currentUser,
    selectedCityId,
    expireFilter,
    setSelectedCityId,
    setExpireFilter,
  } = useAppStore();

  const [expandedStoreId, setExpandedStoreId] = useState<string | null>(null);
  const [expandedBrandId, setExpandedBrandId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const filteredStores = useMemo(() => {
    if (!selectedCityId) return storeInventories;
    return storeInventories.filter((s) => s.cityId === selectedCityId);
  }, [selectedCityId, storeInventories]);

  const summary = useMemo(() => {
    const totalStores = filteredStores.length;
    let totalQuantity = 0;
    let expire30Total = 0;
    let expire60Total = 0;
    let expire90Total = 0;

    filteredStores.forEach((store) => {
      totalQuantity += store.totalQuantity;
      expire30Total += store.expire30Quantity;
      expire60Total += store.expire60Quantity;
      expire90Total += store.expire90Quantity;
    });

    let displayQuantity = totalQuantity;
    if (expireFilter === '30') displayQuantity = expire30Total;
    else if (expireFilter === '60') displayQuantity = expire30Total + expire60Total;
    else if (expireFilter === '90') displayQuantity = expire30Total + expire60Total + expire90Total;

    return {
      totalStores,
      totalQuantity,
      displayQuantity,
      expire30Total,
      expire60Total,
      expire90Total,
    };
  }, [filteredStores, expireFilter]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    console.log('[InventoryMap] Pull to refresh');
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setRefreshing(false);
    showToast('刷新成功', 'success');
  }, []);

  const toggleStoreExpand = (storeId: string) => {
    setExpandedStoreId(expandedStoreId === storeId ? null : storeId);
    setExpandedBrandId(null);
  };

  const toggleBrandExpand = (brandId: string) => {
    setExpandedBrandId(expandedBrandId === brandId ? null : brandId);
  };

  const handleCityChange = (cityId: string) => {
    setSelectedCityId(cityId);
    setExpandedStoreId(null);
    setExpandedBrandId(null);
    console.log('[InventoryMap] City changed:', cityId);
  };

  const handleFilterChange = (filter: ExpireFilterType) => {
    setExpireFilter(filter);
    console.log('[InventoryMap] Filter changed:', filter);
  };

  const handleInitiateTransfer = (store: StoreInventory) => {
    console.log('[InventoryMap] Initiate transfer from store:', store.storeId);
    Taro.switchTab({ url: '/pages/transfer-suggest/index' });
  };

  const getFilterQuantity = (store: StoreInventory) => {
    return getExpireFilterQuantity(store, expireFilter);
  };

  const filterButtons: { key: ExpireFilterType; label: string }[] = [
    { key: 'all', label: '全部' },
    { key: '30', label: '30天内' },
    { key: '60', label: '60天内' },
    { key: '90', label: '90天内' },
  ];

  return (
    <View className={styles.pageContainer}>
      <PullDownRefresh onRefresh={handleRefresh} refreshing={refreshing}>
        <View className={styles.header}>
          <View className={styles.headerTop}>
            <Text className={styles.pageTitle}>库存地图</Text>
            <View className={styles.userInfo}>
              <Image
                className={styles.userAvatar}
                src={currentUser.avatar}
                mode='aspectFill'
              />
              <Text className={styles.userName}>{currentUser.name}</Text>
            </View>
          </View>

          <ScrollView className={styles.cityScroll} scrollX>
            {cities.map((city) => (
              <View
                key={city.id}
                className={classnames(styles.cityTag, {
                  [styles.active]: selectedCityId === city.id,
                })}
                onClick={() => handleCityChange(city.id)}
              >
                <Text className={styles.cityName}>{city.name}</Text>
                <Text className={styles.cityCount}>{city.storeCount}家门店</Text>
              </View>
            ))}
          </ScrollView>
        </View>

        <View className={styles.filterSection}>
          <View className={styles.filterRow}>
            {filterButtons.map((btn) => (
              <Button
                key={btn.key}
                className={classnames(styles.filterBtn, {
                  [styles.active]: expireFilter === btn.key,
                })}
                onClick={() => handleFilterChange(btn.key)}
              >
                {btn.label}
              </Button>
            ))}
          </View>
        </View>

        <View className={styles.summarySection}>
          <View className={styles.summaryRow}>
            <View className={styles.summaryItem}>
              <Text className={styles.summaryValue}>{summary.displayQuantity}</Text>
              <Text className={styles.summaryLabel}>
                {expireFilter === 'all' ? '总库存(支)' : `临期${expireFilter}天(支)`}
              </Text>
            </View>
            <View className={styles.summaryItem}>
              <Text
                className={classnames(styles.summaryValue, {
                  [styles.highlight]: summary.expire30Total > 0,
                })}
              >
                {summary.expire30Total}
              </Text>
              <Text className={styles.summaryLabel}>30天内到期</Text>
            </View>
            <View className={styles.summaryItem}>
              <Text className={styles.summaryValue}>{summary.totalStores}</Text>
              <Text className={styles.summaryLabel}>涉及门店</Text>
            </View>
          </View>
        </View>

        <ScrollView className={styles.storeList} scrollY>
          {filteredStores.length === 0 ? (
            <View className={styles.emptyState}>
              <Text className={styles.emptyText}>暂无门店库存数据</Text>
            </View>
          ) : (
            filteredStores.map((store) => {
              const stockDays = calculateStockDays(store.totalQuantity, store.monthlyConsumption);
              const displayQuantity = getFilterQuantity(store);
              const isExpanded = expandedStoreId === store.storeId;

              return (
                <View key={store.storeId} className={styles.storeCard}>
                  <View className={styles.storeCardHeader} onClick={() => toggleStoreExpand(store.storeId)}>
                    <View className={styles.storeTitleRow}>
                      <Text className={styles.storeName}>{store.storeName}</Text>
                      <View className={styles.storeTags}>
                        <Text className={classnames('tag', getStockDaysClass(stockDays))}>
                          {getStockDaysText(stockDays)}
                        </Text>
                        {store.expire30Quantity > 0 && (
                          <Text className='tag tagExpire30'>
                            临期{store.expire30Quantity}支
                          </Text>
                        )}
                      </View>
                    </View>

                    <View className={styles.inventoryRow}>
                      <View className={styles.inventoryItem}>
                        <Text className={styles.inventoryNum}>{displayQuantity}</Text>
                        <Text className={styles.inventoryLabel}>
                          {expireFilter === 'all' ? '总库存' : '筛选库存'}
                        </Text>
                      </View>
                      <View className={styles.inventoryItem}>
                        <Text className={classnames(styles.inventoryNum, styles.expire30)}>
                          {store.expire30Quantity}
                        </Text>
                        <Text className={styles.inventoryLabel}>30天</Text>
                      </View>
                      <View className={styles.inventoryItem}>
                        <Text className={classnames(styles.inventoryNum, styles.expire60)}>
                          {store.expire60Quantity}
                        </Text>
                        <Text className={styles.inventoryLabel}>60天</Text>
                      </View>
                      <View className={styles.inventoryItem}>
                        <Text className={classnames(styles.inventoryNum, styles.expire90)}>
                          {store.expire90Quantity}
                        </Text>
                        <Text className={styles.inventoryLabel}>90天</Text>
                      </View>
                    </View>

                    <View className={styles.storeMeta}>
                      <Text>月消耗 {store.monthlyConsumption} 支</Text>
                      <Text>可周转 {stockDays} 天</Text>
                    </View>
                  </View>

                  <View
                    className={classnames(styles.brandList, {
                      [styles.expanded]: isExpanded,
                    })}
                  >
                    {store.brandInventory.map((brand) => {
                      const brandDisplayQty = getExpireFilterQuantity(brand, expireFilter);
                      const isBrandExpanded = expandedBrandId === `${store.storeId}-${brand.brandId}`;

                      return (
                        <View
                          key={brand.brandId}
                          className={styles.brandItem}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleBrandExpand(`${store.storeId}-${brand.brandId}`);
                          }}
                        >
                          <View className={styles.brandHeader}>
                            <View>
                              <Text className={styles.brandName}>{brand.brandName}</Text>
                              <Text className={styles.brandSpec}>{brand.spec}</Text>
                            </View>
                            <Text className={classnames('tag', 'tagMedical')}>
                              ¥{brand.price}
                            </Text>
                          </View>

                          <View className={styles.brandInventory}>
                            <Text>
                              库存: <Text className={styles.brandNum}>{brandDisplayQty}</Text> 支
                            </Text>
                            <Text>
                              月耗: <Text className={styles.brandNum}>{brand.monthlyConsumption}</Text> 支
                            </Text>
                          </View>

                          {isBrandExpanded && (
                            <View className={styles.batchList}>
                              {brand.batches.map((batch) => (
                                <View key={batch.id} className={styles.batchItem}>
                                  <Text className={styles.batchNo}>批号: {batch.batchNo}</Text>
                                  <View>
                                    <Text
                                      className={classnames(
                                        'tag',
                                        getExpireTagClass(batch.daysToExpire)
                                      )}
                                    >
                                      {getExpireTagText(batch.daysToExpire)}
                                    </Text>
                                    <Text className={styles.batchExpire}>
                                      {' '}
                                      {batch.quantity}支 | {formatDate(batch.expireDate)}
                                    </Text>
                                  </View>
                                </View>
                              ))}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>

                  <Button
                    className={styles.expandBtn}
                    onClick={() => toggleStoreExpand(store.storeId)}
                  >
                    {isExpanded ? '收起详情 ▲' : '展开品牌详情 ▼'}
                  </Button>

                  <View className={styles.cardFooter}>
                    <Button
                      className={classnames(styles.footerBtn, styles.secondary)}
                      onClick={() => toggleStoreExpand(store.storeId)}
                    >
                      查看详情
                    </Button>
                    <Button
                      className={classnames(styles.footerBtn, styles.primary)}
                      onClick={() => handleInitiateTransfer(store)}
                    >
                      发起调拨
                    </Button>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      </PullDownRefresh>
    </View>
  );
};

export default InventoryMapPage;
