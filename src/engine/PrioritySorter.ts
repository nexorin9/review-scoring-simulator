/**
 * 整改优先级排序模块
 * 实现整改优先级排序：按失分概率降序输出整改清单
 */

import {
  ScoreResult,
  RemediationItem,
  PriorityList,
  Clause,
  Defect,
  ClauseStatus
} from '../types';

/**
 * 排序选项
 */
export interface SortOptions {
  /** 升序还是降序 */
  ascending?: boolean;
  /** 是否考虑并列情况 */
  handleTies?: boolean;
}

/**
 * 紧急程度排序选项
 */
export interface UrgencySortOptions extends SortOptions {
  /** 截止日期加权因子 */
  deadlineWeight?: number;
  /** 失分概率加权因子 */
  lossProbabilityWeight?: number;
}

/**
 * 按失分概率排序（降序，失分概率高的在前）
 * @param items 整改项目列表
 * @param options 排序选项
 * @returns 排序后的整改项目列表
 */
export function sortByLossProbability(
  items: RemediationItem[],
  options: SortOptions = {}
): RemediationItem[] {
  const { ascending = false, handleTies = true } = options;

  return [...items].sort((a, b) => {
    const diff = b.lossProbability - a.lossProbability;
    if (handleTies && Math.abs(diff) < 0.001) {
      // 失分概率相同时，按优先级排序（优先级数字小的优先级高）
      return a.priority - b.priority;
    }
    return ascending ? -diff : diff;
  });
}

/**
 * 按条款权重排序（降序，权重高的在前）
 * @param clauses 条款列表
 * @param items 整改项目列表
 * @param options 排序选项
 * @returns 排序后的整改项目列表
 */
export function sortByWeight(
  clauses: Clause[],
  items: RemediationItem[],
  options: SortOptions = {}
): RemediationItem[] {
  const { ascending = false, handleTies = true } = options;

  // 构建条款权重映射
  const weightMap = new Map<string, number>();
  for (const clause of clauses) {
    weightMap.set(clause.id, clause.weight.base);
  }

  return [...items].sort((a, b) => {
    const weightA = weightMap.get(a.clauseId) || 0;
    const weightB = weightMap.get(b.clauseId) || 0;
    const diff = weightB - weightA;
    if (handleTies && Math.abs(diff) < 0.001) {
      // 权重相同时，按失分概率排序
      return b.lossProbability - a.lossProbability;
    }
    return ascending ? -diff : diff;
  });
}

/**
 * 按紧急程度排序（截止日期+失分概率）
 * 紧急程度 = 失分概率 * 失分概率权重 + (1/距截止日期天数) * 截止日期权重
 * @param items 整改项目列表
 * @param options 紧急程度排序选项
 * @returns 排序后的整改项目列表
 */
export function sortByUrgency(
  items: RemediationItem[],
  options: UrgencySortOptions = {}
): RemediationItem[] {
  const {
    ascending = false,
    handleTies = true,
    deadlineWeight = 0.4,
    lossProbabilityWeight = 0.6
  } = options;

  // 计算紧急程度得分
  const calculateUrgencyScore = (item: RemediationItem): number => {
    const lossScore = item.lossProbability * lossProbabilityWeight;

    // 如果没有截止日期，只使用失分概率
    if (!item.deadline) {
      return lossScore / lossProbabilityWeight;
    }

    // 计算距截止日期的天数
    const now = new Date();
    const deadline = new Date(item.deadline);
    const daysUntilDeadline = Math.max(
      0,
      Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    );

    // 距截止日期越近，紧急程度越高
    // 使用指数衰减：1/exp(days/30)，30天后权重降到约1/3
    const deadlineScore = daysUntilDeadline > 0
      ? (1 / Math.exp(daysUntilDeadline / 30)) * deadlineWeight
      : deadlineWeight; // 已过截止日期，给予最高权重

    return lossScore + deadlineScore;
  };

  return [...items].sort((a, b) => {
    const scoreA = calculateUrgencyScore(a);
    const scoreB = calculateUrgencyScore(b);
    const diff = scoreB - scoreA;
    if (handleTies && Math.abs(diff) < 0.001) {
      // 紧急程度相同时，按优先级数字排序
      return a.priority - b.priority;
    }
    return ascending ? -diff : diff;
  });
}

/**
 * 从评分结果生成整改项目
 * @param scoreResults 评分结果列表
 * @param defaultDeadline 默认截止日期（可选）
 * @returns 整改项目列表
 */
export function generateRemediationItemsFromScores(
  scoreResults: ScoreResult[],
  defaultDeadline?: Date
): RemediationItem[] {
  return scoreResults
    .filter(result => result.lossProbability > 0) // 只保留有失分风险的
    .map(result => {
      // 合并所有缺陷描述
      const defectDescriptions = result.defects
        .map(d => d.description)
        .filter(desc => desc.length > 0);

      // 合并所有整改建议
      const suggestions = result.remediationSuggestions.filter(s => s.length > 0);

      return {
        clauseId: result.clauseId,
        clauseName: result.clauseName,
        defectDescription: defectDescriptions.length > 0
          ? defectDescriptions.join('; ')
          : `存在 ${result.defects.length} 个待整改缺陷`,
        suggestion: suggestions.length > 0
          ? suggestions.join('; ')
          : '请根据缺陷描述进行整改',
        priority: result.priority,
        urgency: 3, // 默认中等紧急程度
        deadline: defaultDeadline,
        lossProbability: result.lossProbability,
        status: 'pending' as const
      };
    });
}

/**
 * 生成优先级整改清单
 * @param items 整改项目列表
 * @param sortBy 排序方式：loss_probability | weight | urgency
 * @param options 排序选项
 * @returns 优先级整改清单
 */
export function generatePriorityList(
  items: RemediationItem[],
  sortBy: 'loss_probability' | 'weight' | 'urgency' = 'loss_probability',
  options: UrgencySortOptions = {}
): PriorityList {
  // 排序
  let sortedItems: RemediationItem[];
  if (sortBy === 'loss_probability') {
    sortedItems = sortByLossProbability(items, options);
  } else if (sortBy === 'urgency') {
    sortedItems = sortByUrgency(items, options);
  } else {
    // weight 需要额外处理，在调用时传入 clauses
    sortedItems = items;
  }

  // 计算高优先级数量（优先级 1-2 的项目）
  const highPriorityCount = sortedItems.filter(
    item => item.priority <= 2
  ).length;

  return {
    items: sortedItems,
    totalCount: sortedItems.length,
    highPriorityCount,
    generatedAt: new Date()
  };
}

/**
 * 导出整改清单为 CSV 格式
 * @param priorityList 优先级整改清单
 * @returns CSV 字符串
 */
export function exportToCsv(priorityList: PriorityList): string {
  const headers = [
    '优先级',
    '条款ID',
    '条款名称',
    '缺陷描述',
    '整改建议',
    '紧急程度',
    '截止日期',
    '失分概率',
    '状态'
  ];

  const rows = priorityList.items.map(item => [
    item.priority.toString(),
    item.clauseId,
    escapeCsvField(item.clauseName),
    escapeCsvField(item.defectDescription),
    escapeCsvField(item.suggestion),
    item.urgency.toString(),
    item.deadline ? formatDate(item.deadline) : '',
    (item.lossProbability * 100).toFixed(1) + '%',
    item.status
  ]);

  return [
    headers.join(','),
    ...rows.map(row => row.join(','))
  ].join('\n');
}

/**
 * 导出整改清单为 JSON 格式
 * @param priorityList 优先级整改清单
 * @returns JSON 字符串
 */
export function exportToJson(priorityList: PriorityList): string {
  return JSON.stringify(priorityList, null, 2);
}

/**
 * 导出整改清单为 Markdown 格式
 * @param priorityList 优先级整改清单
 * @param title 标题
 * @returns Markdown 字符串
 */
export function exportToMarkdown(
  priorityList: PriorityList,
  title: string = '整改优先级清单'
): string {
  const lines: string[] = [
    `# ${title}`,
    '',
    `生成时间：${formatDate(priorityList.generatedAt)}`,
    '',
    `## 概览`,
    '',
    `- 总数：${priorityList.totalCount}`,
    `- 高优先级：${priorityList.highPriorityCount}`,
    '',
    `## 整改清单`,
    ''
  ];

  // 按优先级分组
  const grouped = new Map<number, RemediationItem[]>();
  for (const item of priorityList.items) {
    const group = grouped.get(item.priority) || [];
    group.push(item);
    grouped.set(item.priority, group);
  }

  // 输出每个优先级组
  const sortedPriorities = Array.from(grouped.keys()).sort();
  for (const priority of sortedPriorities) {
    const groupItems = grouped.get(priority)!;
    lines.push(`### 优先级 ${priority}（${groupItems.length} 项）`);
    lines.push('');

    for (const item of groupItems) {
      lines.push(`#### ${item.clauseId} - ${item.clauseName}`);
      lines.push('');
      lines.push(`- **缺陷描述**：${item.defectDescription}`);
      lines.push(`- **整改建议**：${item.suggestion}`);
      lines.push(`- **失分概率**：${(item.lossProbability * 100).toFixed(1)}%`);
      lines.push(`- **紧急程度**：${item.urgency}/5`);
      if (item.deadline) {
        lines.push(`- **截止日期**：${formatDate(item.deadline)}`);
      }
      lines.push(`- **状态**：${getStatusText(item.status)}`);
      lines.push('');
    }
  }

  return lines.join('\n');
}

/**
 * 保存整改清单到文件
 * @param priorityList 优先级整改清单
 * @param filePath 文件路径
 * @param format 格式：csv | json | markdown
 */
export async function savePriorityList(
  priorityList: PriorityList,
  filePath: string,
  format: 'csv' | 'json' | 'markdown' = 'csv'
): Promise<void> {
  const fs = await import('fs');

  let content: string;
  switch (format) {
    case 'csv':
      content = exportToCsv(priorityList);
      break;
    case 'json':
      content = exportToJson(priorityList);
      break;
    case 'markdown':
      content = exportToMarkdown(priorityList);
      break;
    default:
      throw new Error(`不支持的格式：${format}`);
  }

  // 确保目录存在
  const dir = filePath.substring(0, filePath.lastIndexOf('/'));
  if (dir && !fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(filePath, content, 'utf-8');
}

// ============ 辅助函数 ============

/**
 * 转义 CSV 字段
 * @param field 字段值
 * @returns 转义后的字段值
 */
function escapeCsvField(field: string): string {
  if (!field) return '';
  // 如果字段包含逗号、引号或换行符，需要用双引号包裹
  if (field.includes(',') || field.includes('"') || field.includes('\n')) {
    // 双引号转义为两个双引号
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}

/**
 * 格式化日期
 * @param date 日期
 * @returns 格式化后的日期字符串
 */
function formatDate(date: Date): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 获取状态文本
 * @param status 状态
 * @returns 状态中文文本
 */
function getStatusText(status: RemediationItem['status']): string {
  const statusMap: Record<RemediationItem['status'], string> = {
    pending: '待整改',
    in_progress: '整改中',
    completed: '已整改',
    verified: '已验收'
  };
  return statusMap[status] || status;
}

/**
 * 更新整改项目状态
 * @param items 整改项目列表
 * @param clauseId 条款ID
 * @param status 新状态
 * @returns 更新后的整改项目列表
 */
export function updateItemStatus(
  items: RemediationItem[],
  clauseId: string,
  status: RemediationItem['status']
): RemediationItem[] {
  return items.map(item =>
    item.clauseId === clauseId ? { ...item, status } : item
  );
}

/**
 * 筛选整改项目
 * @param items 整改项目列表
 * @param filter 筛选条件
 * @returns 筛选后的整改项目列表
 */
export function filterRemediationItems(
  items: RemediationItem[],
  filter: {
    minPriority?: number;
    maxPriority?: number;
    minLossProbability?: number;
    maxLossProbability?: number;
    status?: RemediationItem['status'];
    clauseIds?: string[];
  }
): RemediationItem[] {
  return items.filter(item => {
    if (filter.minPriority !== undefined && item.priority < filter.minPriority) {
      return false;
    }
    if (filter.maxPriority !== undefined && item.priority > filter.maxPriority) {
      return false;
    }
    if (filter.minLossProbability !== undefined &&
        item.lossProbability < filter.minLossProbability) {
      return false;
    }
    if (filter.maxLossProbability !== undefined &&
        item.lossProbability > filter.maxLossProbability) {
      return false;
    }
    if (filter.status !== undefined && item.status !== filter.status) {
      return false;
    }
    if (filter.clauseIds !== undefined &&
        !filter.clauseIds.includes(item.clauseId)) {
      return false;
    }
    return true;
  });
}
