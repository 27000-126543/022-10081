import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, ScrollView, Input, Image, PullDownRefresh } from '@tarojs/components';
import classnames from 'classnames';
import styles from './index.module.scss';
import { useAppStore } from '@/store';
import type { LogisticsTask, AbnormalRecord } from '@/types';
import {
  formatDate,
  getExpireTagClass,
  getExpireTagText,
  scanCode,
  chooseImage,
  showToast,
  showModal,
} from '@/utils';

interface TaskFormState {
  scanCodes: string[];
  coldPackPhoto: string;
  actualQuantity: number;
  hasAbnormal: boolean;
  abnormalQuantity: number;
  abnormalDescription: string;
}

interface ResponsibilityFormState {
  selectedParty: 'sender' | 'receiver' | 'logistics' | null;
  comment: string;
}

const LogisticsPage: React.FC = () => {
  const {
    logisticsTasks,
    abnormalRecords,
    logisticsTab,
    setLogisticsTab,
    completeOutbound,
    completeInbound,
    confirmResponsibility,
  } = useAppStore();

  const [refreshing, setRefreshing] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [expandedAbnormalId, setExpandedAbnormalId] = useState<string | null>(null);
  const [taskForms, setTaskForms] = useState<Record<string, TaskFormState>>({});
  const [responsibilityForms, setResponsibilityForms] = useState<Record<string, ResponsibilityFormState>>({});

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    console.log('[Logistics] Pull to refresh');
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setRefreshing(false);
    showToast('刷新成功', 'success');
  }, []);

  const outboundTasks = useMemo(() => {
    return logisticsTasks.filter((task) => task.type === 'outbound');
  }, [logisticsTasks]);

  const inboundTasks = useMemo(() => {
    return logisticsTasks.filter((task) => task.type === 'inbound');
  }, [logisticsTasks]);

  const pendingAbnormalRecords = useMemo(() => {
    return abnormalRecords.filter((record) => record.status === 'pending');
  }, [abnormalRecords]);

  const summary = useMemo(() => {
    const outboundCount = outboundTasks.length;
    const inboundCount = inboundTasks.length;
    const abnormalCount = pendingAbnormalRecords.length;

    return {
      outboundCount,
      inboundCount,
      abnormalCount,
    };
  }, [outboundTasks, inboundTasks, pendingAbnormalRecords]);

  const getTaskForm = (taskId: string): TaskFormState => {
    if (!taskForms[taskId]) {
      return {
        scanCodes: [],
        coldPackPhoto: '',
        actualQuantity: 0,
        hasAbnormal: false,
        abnormalQuantity: 0,
        abnormalDescription: '',
      };
    }
    return taskForms[taskId];
  };

  const updateTaskForm = (taskId: string, updates: Partial<TaskFormState>) => {
    setTaskForms((prev) => ({
      ...prev,
      [taskId]: {
        ...getTaskForm(taskId),
        ...updates,
      },
    }));
  };

  const getResponsibilityForm = (recordId: string): ResponsibilityFormState => {
    if (!responsibilityForms[recordId]) {
      return {
        selectedParty: null,
        comment: '',
      };
    }
    return responsibilityForms[recordId];
  };

  const updateResponsibilityForm = (recordId: string, updates: Partial<ResponsibilityFormState>) => {
    setResponsibilityForms((prev) => ({
      ...prev,
      [recordId]: {
        ...getResponsibilityForm(recordId),
        ...updates,
      },
    }));
  };

  const toggleTaskExpand = (taskId: string) => {
    setExpandedTaskId(expandedTaskId === taskId ? null : taskId);
  };

  const toggleAbnormalExpand = (recordId: string) => {
    setExpandedAbnormalId(expandedAbnormalId === recordId ? null : recordId);
  };

  const handleScanCode = async (taskId: string) => {
    const result = await scanCode();
    if (result) {
      const form = getTaskForm(taskId);
      if (form.scanCodes.includes(result)) {
        showToast('该条码已扫描', 'none');
        return;
      }
      updateTaskForm(taskId, {
        scanCodes: [...form.scanCodes, result],
      });
      showToast('扫码成功', 'success');
    }
  };

  const handleRemoveCode = (taskId: string, code: string) => {
    const form = getTaskForm(taskId);
    updateTaskForm(taskId, {
      scanCodes: form.scanCodes.filter((c) => c !== code),
    });
  };

  const handleUploadPhoto = async (taskId: string) => {
    const result = await chooseImage();
    if (result) {
      updateTaskForm(taskId, {
        coldPackPhoto: result,
      });
      showToast('照片上传成功', 'success');
    }
  };

  const handleQuantityChange = (taskId: string, delta: number, max: number) => {
    const form = getTaskForm(taskId);
    const newQuantity = Math.max(0, Math.min(max, form.actualQuantity + delta));
    updateTaskForm(taskId, {
      actualQuantity: newQuantity,
    });
  };

  const handleAbnormalQuantityChange = (taskId: string, delta: number, max: number) => {
    const form = getTaskForm(taskId);
    const newQuantity = Math.max(0, Math.min(max, form.abnormalQuantity + delta));
    updateTaskForm(taskId, {
      abnormalQuantity: newQuantity,
    });
  };

  const handleCompleteOutbound = async (task: LogisticsTask) => {
    const form = getTaskForm(task.applicationId);

    if (form.scanCodes.length === 0) {
      showToast('请先扫描产品条码', 'none');
      return;
    }

    if (form.scanCodes.length !== task.quantity) {
      const confirmed = await showModal(
        '扫码数量不符',
        `应扫${task.quantity}支，已扫${form.scanCodes.length}支，是否继续？`
      );
      if (!confirmed) return;
    }

    if (!form.coldPackPhoto) {
      showToast('请上传冷藏包照片', 'none');
      return;
    }

    const confirmed = await showModal(
      '确认出库',
      `确认完成出库？\n${task.brandName} ${task.spec}\n数量：${task.quantity}支\n批号：${task.batchNo}`
    );

    if (!confirmed) return;

    completeOutbound(task.applicationId, form.coldPackPhoto, form.scanCodes);
    showToast('出库完成', 'success');
    setExpandedTaskId(null);
    setTaskForms((prev) => {
      const newForms = { ...prev };
      delete newForms[task.applicationId];
      return newForms;
    });
  };

  const handleCompleteInbound = async (task: LogisticsTask) => {
    const form = getTaskForm(task.applicationId);

    if (form.scanCodes.length === 0) {
      showToast('请先扫描产品条码', 'none');
      return;
    }

    if (form.hasAbnormal && form.abnormalQuantity === 0) {
      showToast('请填写异常数量', 'none');
      return;
    }

    if (form.hasAbnormal && !form.abnormalDescription.trim()) {
      showToast('请填写异常描述', 'none');
      return;
    }

    const actualQuantity = task.quantity - form.abnormalQuantity;

    const confirmed = await showModal(
      '确认入库',
      `确认完成入库？\n${task.brandName} ${task.spec}\n应收：${task.quantity}支\n实收：${actualQuantity}支${form.hasAbnormal ? `\n异常短少：${form.abnormalQuantity}支` : ''}`
    );

    if (!confirmed) return;

    completeInbound(
      task.applicationId,
      actualQuantity,
      form.hasAbnormal
        ? {
            quantity: form.abnormalQuantity,
            description: form.abnormalDescription,
          }
        : undefined
    );

    showToast(form.hasAbnormal ? '已提交异常报告' : '入库完成', 'success');
    setExpandedTaskId(null);
    setTaskForms((prev) => {
      const newForms = { ...prev };
      delete newForms[task.applicationId];
      return newForms;
    });
  };

  const handleConfirmResponsibility = async (record: AbnormalRecord) => {
    const form = getResponsibilityForm(record.id);

    if (!form.selectedParty) {
      showToast('请选择责任方', 'none');
      return;
    }

    if (!form.comment.trim()) {
      showToast('请填写处理备注', 'none');
      return;
    }

    const confirmed = await showModal(
      '确认责任',
      `确认责任方为${form.selectedParty === 'sender' ? '出库方' : form.selectedParty === 'receiver' ? '接收方' : '物流方'}？`
    );

    if (!confirmed) return;

    confirmResponsibility(record.id, form.selectedParty, form.comment);
    showToast('责任确认完成', 'success');
    setExpandedAbnormalId(null);
    setResponsibilityForms((prev) => {
      const newForms = { ...prev };
      delete newForms[record.id];
      return newForms;
    });
  };

  const renderTaskCard = (task: LogisticsTask) => {
    const isExpanded = expandedTaskId === task.applicationId;
    const form = getTaskForm(task.applicationId);
    const daysToExpire = Math.ceil(
      (new Date(task.expireDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
    );

    return (
      <View key={task.applicationId} className={styles.taskCard}>
        <View className={styles.cardHeader} onClick={() => toggleTaskExpand(task.applicationId)}>
          <View className={styles.cardTitleRow}>
            <View className={styles.brandInfo}>
              <Text className={styles.applicationNo}>{task.applicationNo}</Text>
              <Text className={styles.brandName}>{task.brandName}</Text>
              <Text className={styles.brandSpec}>{task.spec} | 批号：{task.batchNo}</Text>
            </View>
            <Text className={classnames(styles.typeTag, styles[task.type])}>
              {task.type === 'outbound' ? '出库' : '入库'}
            </Text>
          </View>

          <View className={styles.transferRoute}>
            <View className={styles.storeNode}>
              <Text className={styles.storeLabel}>出库门店</Text>
              <Text className={styles.storeName}>{task.fromStoreName}</Text>
            </View>
            <Text className={styles.transferArrow}>→</Text>
            <View className={styles.storeNode}>
              <Text className={styles.storeLabel}>入库门店</Text>
              <Text className={styles.storeName}>{task.toStoreName}</Text>
            </View>
          </View>
        </View>

        {isExpanded && (
          <>
            <View className={styles.cardBody}>
              <View className={styles.infoSection}>
                <View className={styles.infoRow}>
                  <Text className={styles.infoLabel}>调拨数量</Text>
                  <Text className={styles.infoValue}>{task.quantity} 支</Text>
                </View>
                <View className={styles.infoRow}>
                  <Text className={styles.infoLabel}>有效期</Text>
                  <View className={styles.infoValue}>
                    <Text>{formatDate(task.expireDate)}</Text>
                    <Text className={classnames(styles.expireTag, styles[getExpireTagClass(daysToExpire)])}>
                      {getExpireTagText(daysToExpire)}
                    </Text>
                  </View>
                </View>
              </View>

              {task.type === 'outbound' && (
                <>
                  <View className={styles.scanSection}>
                    <Text className={styles.scanLabel}>
                      扫码装箱 ({form.scanCodes.length}/{task.quantity})
                    </Text>
                    {form.scanCodes.length > 0 && (
                      <View className={styles.scanCodes}>
                        {form.scanCodes.map((code) => (
                          <Text
                            key={code}
                            className={styles.scanCodeTag}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveCode(task.applicationId, code);
                            }}
                          >
                            {code} ×
                          </Text>
                        ))}
                      </View>
                    )}
                    <button
                      className={styles.scanBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleScanCode(task.applicationId);
                      }}
                    >
                      扫码
                    </button>
                  </View>

                  <View className={styles.photoSection}>
                    <Text className={styles.photoLabel}>冷藏包照片</Text>
                    <View
                      className={styles.photoArea}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUploadPhoto(task.applicationId);
                      }}
                    >
                      {form.coldPackPhoto ? (
                        <Image className={styles.photoImage} src={form.coldPackPhoto} mode='aspectFill' />
                      ) : (
                        <View className={styles.photoPlaceholder}>
                          <Text className={styles.photoIcon}>📷</Text>
                          <Text className={styles.photoText}>点击上传冷藏包照片</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </>
              )}

              {task.type === 'inbound' && (
                <>
                  <View className={styles.scanSection}>
                    <Text className={styles.scanLabel}>
                      扫码验收 ({form.scanCodes.length}/{task.quantity})
                    </Text>
                    {form.scanCodes.length > 0 && (
                      <View className={styles.scanCodes}>
                        {form.scanCodes.map((code) => (
                          <Text
                            key={code}
                            className={styles.scanCodeTag}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveCode(task.applicationId, code);
                            }}
                          >
                            {code} ×
                          </Text>
                        ))}
                      </View>
                    )}
                    <button
                      className={styles.scanBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleScanCode(task.applicationId);
                      }}
                    >
                      扫码
                    </button>
                  </View>

                  <View className={styles.quantitySection}>
                    <Text className={styles.quantityLabel}>实收数量</Text>
                    <View className={styles.quantitySelector}>
                      <button
                        className={styles.quantityBtn}
                        disabled={form.actualQuantity <= 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQuantityChange(task.applicationId, -1, task.quantity);
                        }}
                      >
                        -
                      </button>
                      <Input
                        className={styles.quantityInput}
                        type='number'
                        value={String(form.actualQuantity || task.quantity)}
                        onInput={(e) => {
                          e.stopPropagation();
                          const val = parseInt(e.detail.value) || 0;
                          updateTaskForm(task.applicationId, {
                            actualQuantity: Math.max(0, Math.min(task.quantity, val)),
                          });
                        }}
                      />
                      <button
                        className={styles.quantityBtn}
                        disabled={form.actualQuantity >= task.quantity}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQuantityChange(task.applicationId, 1, task.quantity);
                        }}
                      >
                        +
                      </button>
                    </View>
                  </View>

                  <View className={styles.abnormalSection}>
                    <View
                      className={styles.abnormalToggle}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateTaskForm(task.applicationId, {
                          hasAbnormal: !form.hasAbnormal,
                        });
                      }}
                    >
                      <View className={classnames(styles.abnormalCheckbox, form.hasAbnormal && styles.checked)}>
                        {form.hasAbnormal && <View className={styles.abnormalCheckboxInner} />}
                      </View>
                      <Text className={styles.abnormalText}>存在异常短少</Text>
                    </View>

                    {form.hasAbnormal && (
                      <>
                        <View className={styles.quantitySection}>
                          <Text className={styles.quantityLabel}>短少数量</Text>
                          <View className={styles.quantitySelector}>
                            <button
                              className={styles.quantityBtn}
                              disabled={form.abnormalQuantity <= 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAbnormalQuantityChange(task.applicationId, -1, task.quantity);
                              }}
                            >
                              -
                            </button>
                            <Input
                              className={styles.quantityInput}
                              type='number'
                              value={String(form.abnormalQuantity)}
                              onInput={(e) => {
                                e.stopPropagation();
                                const val = parseInt(e.detail.value) || 0;
                                updateTaskForm(task.applicationId, {
                                  abnormalQuantity: Math.max(0, Math.min(task.quantity, val)),
                                });
                              }}
                            />
                            <button
                              className={styles.quantityBtn}
                              disabled={form.abnormalQuantity >= task.quantity}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAbnormalQuantityChange(task.applicationId, 1, task.quantity);
                              }}
                            >
                              +
                            </button>
                          </View>
                        </View>

                        <Input
                          className={styles.abnormalInput}
                          type='text'
                          placeholder='请描述异常情况...'
                          value={form.abnormalDescription}
                          onInput={(e) => {
                            e.stopPropagation();
                            updateTaskForm(task.applicationId, {
                              abnormalDescription: e.detail.value,
                            });
                          }}
                        />
                      </>
                    )}
                  </View>
                </>
              )}
            </View>

            <View className={styles.cardFooter}>
              <button
                className={styles.actionBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  task.type === 'outbound'
                    ? handleCompleteOutbound(task)
                    : handleCompleteInbound(task);
                }}
              >
                {task.type === 'outbound' ? '确认出库' : '确认入库'}
              </button>
            </View>
          </>
        )}
      </View>
    );
  };

  const renderAbnormalCard = (record: AbnormalRecord) => {
    const isExpanded = expandedAbnormalId === record.id;
    const form = getResponsibilityForm(record.id);

    return (
      <View key={record.id} className={styles.taskCard}>
        <View className={styles.cardHeader} onClick={() => toggleAbnormalExpand(record.id)}>
          <View className={styles.cardTitleRow}>
            <View className={styles.brandInfo}>
              <Text className={styles.applicationNo}>{record.applicationNo}</Text>
              <Text className={styles.brandName}>异常处理</Text>
              <Text className={styles.brandSpec}>
                {record.type === 'shortage' ? '短少' : record.type === 'damage' ? '破损' : '过期'}：
                {record.quantity} 支
              </Text>
            </View>
            <Text className={classnames(styles.typeTag, styles.outbound)}>待确认</Text>
          </View>
        </View>

        <View className={styles.cardBody}>
          <View className={styles.abnormalCard}>
            <Text className={styles.abnormalTitle}>异常描述</Text>
            <Text className={styles.abnormalDesc}>{record.description}</Text>
            <View className={styles.abnormalMeta}>
              <Text>上报人：{record.reportedBy}</Text>
              <Text>{record.reportTime}</Text>
            </View>
          </View>

          {isExpanded && (
            <View className={styles.responsibilitySection}>
              <Text className={styles.responsibilityLabel}>认定责任方</Text>
              <View className={styles.responsibilityOptions}>
                <button
                  className={classnames(
                    styles.responsibilityOption,
                    form.selectedParty === 'sender' && styles.selected
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateResponsibilityForm(record.id, { selectedParty: 'sender' });
                  }}
                >
                  出库方
                </button>
                <button
                  className={classnames(
                    styles.responsibilityOption,
                    form.selectedParty === 'receiver' && styles.selected
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateResponsibilityForm(record.id, { selectedParty: 'receiver' });
                  }}
                >
                  接收方
                </button>
                <button
                  className={classnames(
                    styles.responsibilityOption,
                    form.selectedParty === 'logistics' && styles.selected
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateResponsibilityForm(record.id, { selectedParty: 'logistics' });
                  }}
                >
                  物流方
                </button>
              </View>

              <Input
                className={styles.responsibilityComment}
                type='text'
                placeholder='请填写处理备注...'
                value={form.comment}
                onInput={(e) => {
                  e.stopPropagation();
                  updateResponsibilityForm(record.id, { comment: e.detail.value });
                }}
              />

              <button
                className={styles.confirmBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  handleConfirmResponsibility(record);
                }}
              >
                确认责任
              </button>
            </View>
          )}
        </View>
      </View>
    );
  };

  const currentTasks = logisticsTab === 'outbound' ? outboundTasks : inboundTasks;

  return (
    <View className={styles.pageContainer}>
      <PullDownRefresh refreshing={refreshing} onRefresh={handleRefresh}>
        <View className={styles.header}>
          <Text className={styles.pageTitle}>物流交接</Text>
          <Text className={styles.pageSubtitle}>扫码装箱 · 验收入库 · 异常处理</Text>
          <View className={styles.statsRow}>
            <View className={styles.statItem}>
              <Text className={styles.statValue}>{summary.outboundCount}</Text>
              <Text className={styles.statLabel}>待出库</Text>
            </View>
            <View className={styles.statItem}>
              <Text className={styles.statValue}>{summary.inboundCount}</Text>
              <Text className={styles.statLabel}>待入库</Text>
            </View>
            <View className={styles.statItem}>
              <Text className={styles.statValue}>{summary.abnormalCount}</Text>
              <Text className={styles.statLabel}>待处理</Text>
            </View>
          </View>
        </View>

        <View className={styles.tabSection}>
          <button
            className={classnames(styles.tabItem, logisticsTab === 'outbound' && styles.active)}
            onClick={() => setLogisticsTab('outbound')}
          >
            出库任务
          </button>
          <button
            className={classnames(styles.tabItem, logisticsTab === 'inbound' && styles.active)}
            onClick={() => setLogisticsTab('inbound')}
          >
            入库任务
          </button>
        </View>

        <ScrollView className={styles.content} scrollY>
          {pendingAbnormalRecords.length > 0 && (
            <View style={{ marginBottom: 32 }}>
              <Text
                style={{
                  fontSize: 28,
                  fontWeight: 600,
                  color: '#262626',
                  marginBottom: 16,
                  display: 'block',
                }}
              >
                待确认异常 ({pendingAbnormalRecords.length})
              </Text>
              {pendingAbnormalRecords.map(renderAbnormalCard)}
            </View>
          )}

          {currentTasks.length > 0 ? (
            currentTasks.map(renderTaskCard)
          ) : (
            <View className={styles.emptyState}>
              <Text style={{ fontSize: 80 }}>📦</Text>
              <Text className={styles.emptyText}>
                暂无{logisticsTab === 'outbound' ? '出库' : '入库'}任务
              </Text>
            </View>
          )}
        </ScrollView>
      </PullDownRefresh>
    </View>
  );
};

export default LogisticsPage;
