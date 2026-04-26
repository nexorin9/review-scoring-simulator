/**
 * 失分概率计算模块
 * 实现失分概率计算：P(失分) = f(材料缺陷度, 历史失分率, 条款权重)
 */

import {
  Clause,
  Defect,
  DefectSeverity,
  Weight,
  ScoreResult,
  OverallScoreResult,
  HistoricalLossRecord,
  DefectReport
} from '../types';

/**
 * 缺陷度计算选项
 */
export interface DefectDegreeOptions {
  /** 是否考虑缺陷严重程度权重 */
  useSeverityWeight?: boolean;
  /** 是否考虑缺陷数量 */
  useDefectCount?: boolean;
  /** 严重程度权重映射 */
  severityWeights?: Record<DefectSeverity, number>;
}

/**
 * 历史失分率计算选项
 */
export interface HistoricalRateOptions {
  /** 最大历史记录数（用于计算加权平均） */
  maxRecords?: number;
  /** 时间衰减因子 */
  timeDecayFactor?: number;
}

/**
 * 失分概率计算选项
 */
export interface LossProbabilityOptions {
  /** 缺陷度权重 */
  defectWeight?: number;
  /** 历史失分率权重 */
  historicalWeight?: number;
  /** 条款权重系数 */
  clauseWeightCoefficient?: number;
}

/**
 * 评分计算选项
 */
export interface ScoreCalculationOptions {
  /** 及格分数线 */
  passingScore?: number;
  /** 是否计算详细结果 */
  detailed?: boolean;
}

/**
 * 计算单个缺陷的缺陷度贡献
 * @param defect 缺陷
 * @param severityWeights 严重程度权重映射
 * @returns 缺陷度贡献值 (0-1)
 */
export function calculateDefectContribution(
  defect: Defect,
  severityWeights: Record<DefectSeverity, number> = {
    [DefectSeverity.CRITICAL]: 1.0,
    [DefectSeverity.MAJOR]: 0.7,
    [DefectSeverity.MINOR]: 0.4,
    [DefectSeverity.WARNING]: 0.2
  }
): number {
  return severityWeights[defect.severity] || 0.5;
}

/**
 * 计算缺陷度（0-1）
 * 基于缺陷数量和严重程度计算综合缺陷度
 * @param defects 缺陷列表
 * @param totalExpectedItems 期望检查项总数
 * @param options 计算选项
 * @returns 缺陷度 (0-1)
 */
export function calculateDefectDegree(
  defects: Defect[],
  totalExpectedItems: number,
  options: DefectDegreeOptions = {}
): number {
  const {
    useSeverityWeight = true,
    useDefectCount = true,
    severityWeights = {
      [DefectSeverity.CRITICAL]: 1.0,
      [DefectSeverity.MAJOR]: 0.7,
      [DefectSeverity.MINOR]: 0.4,
      [DefectSeverity.WARNING]: 0.2
    }
  } = options;

  if (defects.length === 0 || totalExpectedItems === 0) {
    return 0;
  }

  let defectDegree = 0;

  if (useSeverityWeight) {
    // 考虑严重程度的缺陷度计算
    const totalWeight = defects.reduce((sum, defect) => {
      return sum + (severityWeights[defect.severity] || 0.5);
    }, 0);
    defectDegree = totalWeight / totalExpectedItems;
  } else if (useDefectCount) {
    // 仅考虑缺陷数量的缺陷度计算
    defectDegree = defects.length / totalExpectedItems;
  }

  // 限制在 0-1 范围内
  return Math.min(1, Math.max(0, defectDegree));
}

/**
 * 计算历史失分率
 * 基于历史扣分记录计算条款的历史失分率
 * @param clauseId 条款ID
 * @param historicalRecords 历史扣分记录
 * @param options 计算选项
 * @returns 历史失分率 (0-1)
 */
export function calculateHistoricalRate(
  clauseId: string,
  historicalRecords: HistoricalLossRecord[],
  options: HistoricalRateOptions = {}
): number {
  const {
    maxRecords = 10,
    timeDecayFactor = 0.9
  } = options;

  // 筛选当前条款的历史记录
  const clauseRecords = historicalRecords
    .filter(record => record.clauseId === clauseId)
    .sort((a, b) => b.reviewDate.getTime() - a.reviewDate.getTime()) // 按时间倒序
    .slice(0, maxRecords);

  if (clauseRecords.length === 0) {
    return 0; // 无历史记录，返回 0
  }

  // 计算加权平均，考虑时间衰减
  let totalWeight = 0;
  let weightedSum = 0;
  const now = Date.now();

  clauseRecords.forEach((record, index) => {
    // 时间衰减权重：越新的记录权重越高
    const age = now - record.reviewDate.getTime();
    const daysAge = age / (1000 * 60 * 60 * 24);
    const timeWeight = Math.pow(timeDecayFactor, daysAge / 30); // 每月衰减一次

    // 记录在列表中的位置权重（更新的记录权重更高）
    const positionWeight = 1 / (index + 1);

    const weight = timeWeight * positionWeight;
    weightedSum += record.deduction * weight;
    totalWeight += weight;
  });

  if (totalWeight === 0) {
    return 0;
  }

  // 限制在 0-1 范围内
  return Math.min(1, Math.max(0, weightedSum / totalWeight / 100)); // 假设扣分最大为 100
}

/**
 * 计算综合失分概率
 * P(失分) = f(材料缺陷度, 历史失分率, 条款权重)
 * @param defectDegree 缺陷度 (0-1)
 * @param historicalRate 历史失分率 (0-1)
 * @param clauseWeight 条款权重
 * @param options 计算选项
 * @returns 失分概率 (0-1)
 */
export function calculateLossProbability(
  defectDegree: number,
  historicalRate: number,
  clauseWeight: Weight,
  options: LossProbabilityOptions = {}
): number {
  const {
    defectWeight = 0.5,
    historicalWeight = 0.3,
    clauseWeightCoefficient = 0.2
  } = options;

  // 基础失分概率
  const baseLossProbability = defectDegree * defectWeight +
                              historicalRate * historicalWeight;

  // 考虑条款权重的影响
  // 权重越高，该条款失分的影响越大，概率略有提升
  const weightAdjustment = clauseWeight.base * clauseWeightCoefficient;
  const urgencyAdjustment = (clauseWeight.urgency - 3) * 0.02; // 紧急程度偏离3的调整

  // 综合失分概率
  const lossProbability = baseLossProbability + weightAdjustment + urgencyAdjustment;

  // 限制在 0-1 范围内
  return Math.min(1, Math.max(0, lossProbability));
}

/**
 * 计算单条款得分
 * @param clause 条款
 * @param defects 关联的缺陷列表
 * @param historicalRecords 历史扣分记录
 * @param options 计算选项
 * @returns 评分结果
 */
export function calculateClauseScore(
  clause: Clause,
  defects: Defect[],
  historicalRecords: HistoricalLossRecord[] = [],
  options: ScoreCalculationOptions = {}
): ScoreResult {
  // 计算缺陷度
  const totalExpectedItems = clause.subClauses.reduce(
    (sum, sub) => sum + sub.checkPoints.length,
    clause.checkMethod ? 1 : 0
  );
  const defectDegree = calculateDefectDegree(defects, Math.max(1, totalExpectedItems));

  // 计算历史失分率
  const historicalRate = calculateHistoricalRate(clause.id, historicalRecords);

  // 计算失分概率
  const lossProbability = calculateLossProbability(
    defectDegree,
    historicalRate,
    clause.weight
  );

  // 计算得分 (0-100)
  // 得分 = 100 * (1 - 失分概率 * 权重调整)
  const weightMultiplier = 0.5 + clause.weight.base * 0.5; // 权重越高，得分影响越大
  const score = Math.round(100 * (1 - lossProbability * weightMultiplier));

  // 计算优先级 (1-5, 1为最高)
  // 优先级由失分概率和紧急程度共同决定
  const priorityScore = lossProbability * 0.7 + (clause.weight.urgency / 5) * 0.3;
  const priority = Math.ceil(6 - priorityScore * 5); // 转换为 1-5

  // 收集整改建议
  const remediationSuggestions = defects
    .filter(d => d.remediationSuggestion)
    .map(d => d.remediationSuggestion!);

  return {
    clauseId: clause.id,
    clauseName: clause.name,
    defectDegree,
    lossProbability,
    score: Math.max(0, Math.min(100, score)),
    defects,
    remediationSuggestions,
    priority: Math.max(1, Math.min(5, priority))
  };
}

/**
 * 计算整体评审得分
 * @param clauseResults 条款评分结果列表
 * @param defectSummary 缺陷汇总
 * @param options 计算选项
 * @returns 整体评分结果
 */
export function calculateOverallScore(
  clauseResults: ScoreResult[],
  defectSummary: DefectReport,
  options: ScoreCalculationOptions = {}
): OverallScoreResult {
  const { passingScore = 60 } = options;

  if (clauseResults.length === 0) {
    return {
      totalScore: 0,
      passRate: 0,
      clauseResults: [],
      defectSummary,
      evaluatedAt: new Date()
    };
  }

  // 计算总分
  const totalScore = clauseResults.reduce((sum, result) => sum + result.score, 0) /
                     clauseResults.length;

  // 计算通过率
  const passedCount = clauseResults.filter(r => r.score >= passingScore).length;
  const passRate = passedCount / clauseResults.length;

  return {
    totalScore: Math.round(totalScore * 10) / 10, // 保留一位小数
    passRate: Math.round(passRate * 1000) / 1000, // 保留三位小数
    clauseResults,
    defectSummary,
    evaluatedAt: new Date()
  };
}

/**
 * 根据条款库和缺陷报告计算所有条款的评分
 * @param clauses 条款列表
 * @param defectReport 缺陷报告
 * @param historicalRecords 历史扣分记录（可选）
 * @param options 计算选项
 * @returns 整体评分结果
 */
export function calculateAllClauseScores(
  clauses: Clause[],
  defectReport: DefectReport,
  historicalRecords: HistoricalLossRecord[] = [],
  options: ScoreCalculationOptions = {}
): OverallScoreResult {
  const clauseResults: ScoreResult[] = [];

  for (const clause of clauses) {
    // 筛选当前条款的缺陷
    const clauseDefects = defectReport.defects.filter(
      d => d.clauseId === clause.id
    );

    // 计算单条款得分
    const scoreResult = calculateClauseScore(
      clause,
      clauseDefects,
      historicalRecords,
      options
    );

    clauseResults.push(scoreResult);
  }

  // 按优先级排序（可选）
  clauseResults.sort((a, b) => a.priority - b.priority);

  return calculateOverallScore(clauseResults, defectReport, options);
}

/**
 * 估算预期失分
 * @param lossProbability 失分概率
 * @param clauseWeight 条款权重
 * @param maxDeduction 最大扣分
 * @returns 预期扣分
 */
export function estimateExpectedDeduction(
  lossProbability: number,
  clauseWeight: Weight,
  maxDeduction: number = 100
): number {
  const baseDeduction = lossProbability * maxDeduction;
  const weightMultiplier = 0.5 + clauseWeight.base * 0.5;
  return Math.round(baseDeduction * weightMultiplier * 10) / 10;
}

/**
 * 导出评分结果为 JSON
 * @param result 评分结果
 * @returns JSON 字符串
 */
export function exportScoreResultToJson(result: ScoreResult | OverallScoreResult): string {
  return JSON.stringify(result, null, 2);
}
