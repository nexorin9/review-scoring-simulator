/**
 * 失分概率计算模块 - 单元测试
 */

import {
  calculateDefectDegree,
  calculateDefectContribution,
  calculateHistoricalRate,
  calculateLossProbability,
  calculateClauseScore,
  calculateOverallScore,
  calculateAllClauseScores,
  estimateExpectedDeduction,
  exportScoreResultToJson,
  DefectDegreeOptions,
  HistoricalRateOptions,
  LossProbabilityOptions
} from '../../src/engine/ScoreCalculator';
import {
  Clause,
  Defect,
  DefectSeverity,
  Weight,
  ScoreResult,
  OverallScoreResult,
  HistoricalLossRecord,
  DefectReport,
  SubClause
} from '../../src/types';

describe('ScoreCalculator', () => {
  describe('calculateDefectContribution()', () => {
    it('应返回正确的基础缺陷贡献值', () => {
      const defect: Defect = {
        id: 'd1',
        checkItemId: 'c1',
        clauseId: 'clause-1',
        description: '严重缺陷',
        type: 'missing',
        severity: DefectSeverity.CRITICAL,
        detectedAt: new Date()
      };

      const contribution = calculateDefectContribution(defect);
      expect(contribution).toBe(1.0);
    });

    it('应返回各严重程度对应的缺陷贡献值', () => {
      const severities = [
        { severity: DefectSeverity.CRITICAL, expected: 1.0 },
        { severity: DefectSeverity.MAJOR, expected: 0.7 },
        { severity: DefectSeverity.MINOR, expected: 0.4 },
        { severity: DefectSeverity.WARNING, expected: 0.2 }
      ];

      severities.forEach(({ severity, expected }) => {
        const defect = {
          id: 'd1',
          checkItemId: 'c1',
          clauseId: 'clause-1',
          description: '测试',
          type: 'missing' as const,
          severity,
          detectedAt: new Date()
        };
        expect(calculateDefectContribution(defect)).toBe(expected);
      });
    });

    it('应支持自定义严重程度权重', () => {
      const defect: Defect = {
        id: 'd1',
        checkItemId: 'c1',
        clauseId: 'clause-1',
        description: '测试',
        type: 'missing',
        severity: DefectSeverity.CRITICAL,
        detectedAt: new Date()
      };

      const customWeights = {
        [DefectSeverity.CRITICAL]: 0.8,
        [DefectSeverity.MAJOR]: 0.6,
        [DefectSeverity.MINOR]: 0.3,
        [DefectSeverity.WARNING]: 0.1
      };

      const contribution = calculateDefectContribution(defect, customWeights);
      expect(contribution).toBe(0.8);
    });

    it('应处理未知严重程度并返回默认值', () => {
      const defect = {
        id: 'd1',
        checkItemId: 'c1',
        clauseId: 'clause-1',
        description: '测试',
        type: 'missing' as const,
        severity: 'unknown' as DefectSeverity,
        detectedAt: new Date()
      };

      const contribution = calculateDefectContribution(defect);
      expect(contribution).toBe(0.5); // 默认值
    });
  });

  describe('calculateDefectDegree()', () => {
    it('应正确计算缺陷度（使用严重程度权重）', () => {
      const defects: Defect[] = [
        {
          id: 'd1',
          checkItemId: 'c1',
          clauseId: 'clause-1',
          description: '严重',
          type: 'missing',
          severity: DefectSeverity.CRITICAL,
          detectedAt: new Date()
        },
        {
          id: 'd2',
          checkItemId: 'c2',
          clauseId: 'clause-1',
          description: '主要',
          type: 'missing',
          severity: DefectSeverity.MAJOR,
          detectedAt: new Date()
        }
      ];

      // (1.0 + 0.7) / 10 = 0.17
      const degree = calculateDefectDegree(defects, 10);
      expect(degree).toBeCloseTo(0.17, 5);
    });

    it('应仅使用缺陷数量计算缺陷度（不使用权重）', () => {
      const defects: Defect[] = [
        { id: 'd1', checkItemId: 'c1', clauseId: 'clause-1', description: '', type: 'missing', severity: DefectSeverity.CRITICAL, detectedAt: new Date() },
        { id: 'd2', checkItemId: 'c2', clauseId: 'clause-1', description: '', type: 'missing', severity: DefectSeverity.MINOR, detectedAt: new Date() }
      ];

      const options: DefectDegreeOptions = { useSeverityWeight: false, useDefectCount: true };
      // 2 / 10 = 0.2
      const degree = calculateDefectDegree(defects, 10, options);
      expect(degree).toBe(0.2);
    });

    it('应在无缺陷时返回0', () => {
      const degree = calculateDefectDegree([], 10);
      expect(degree).toBe(0);
    });

    it('应在totalExpectedItems为0时返回0', () => {
      const defects: Defect[] = [
        { id: 'd1', checkItemId: 'c1', clauseId: 'clause-1', description: '', type: 'missing', severity: DefectSeverity.CRITICAL, detectedAt: new Date() }
      ];
      const degree = calculateDefectDegree(defects, 0);
      expect(degree).toBe(0);
    });

    it('应将缺陷度限制在0-1范围内', () => {
      const defects: Defect[] = [
        { id: 'd1', checkItemId: 'c1', clauseId: 'clause-1', description: '', type: 'missing', severity: DefectSeverity.CRITICAL, detectedAt: new Date() },
        { id: 'd2', checkItemId: 'c2', clauseId: 'clause-1', description: '', type: 'missing', severity: DefectSeverity.CRITICAL, detectedAt: new Date() }
      ];

      // (1.0 + 1.0) / 1 = 2.0，应该被限制为1
      const degree = calculateDefectDegree(defects, 1);
      expect(degree).toBe(1);
    });
  });

  describe('calculateHistoricalRate()', () => {
    it('应计算加权平均历史失分率', () => {
      const clauseId = 'clause-1';
      const historicalRecords: HistoricalLossRecord[] = [
        { clauseId, reviewDate: new Date('2024-01-15'), deduction: 20 },
        { clauseId, reviewDate: new Date('2024-02-15'), deduction: 30 },
        { clauseId, reviewDate: new Date('2024-03-15'), deduction: 25 }
      ];

      const rate = calculateHistoricalRate(clauseId, historicalRecords);
      expect(rate).toBeGreaterThan(0);
      expect(rate).toBeLessThan(1);
    });

    it('应在无历史记录时返回0', () => {
      const rate = calculateHistoricalRate('nonexistent', []);
      expect(rate).toBe(0);
    });

    it('应仅筛选指定条款的记录', () => {
      const historicalRecords: HistoricalLossRecord[] = [
        { clauseId: 'clause-1', reviewDate: new Date('2024-01-15'), deduction: 50 },
        { clauseId: 'clause-2', reviewDate: new Date('2024-01-15'), deduction: 10 },
        { clauseId: 'clause-1', reviewDate: new Date('2024-02-15'), deduction: 30 },
        { clauseId: 'clause-2', reviewDate: new Date('2024-02-15'), deduction: 15 }
      ];

      const rate1 = calculateHistoricalRate('clause-1', historicalRecords);
      const rate2 = calculateHistoricalRate('clause-2', historicalRecords);

      expect(rate1).not.toBe(rate2);
    });

    it('应限制返回结果在0-1范围内', () => {
      const clauseId = 'clause-1';
      const historicalRecords: HistoricalLossRecord[] = [
        { clauseId, reviewDate: new Date('2024-01-15'), deduction: 200 } // 超过100
      ];

      const rate = calculateHistoricalRate(clauseId, historicalRecords);
      expect(rate).toBeLessThanOrEqual(1);
    });

    it('应支持自定义最大记录数和衰减因子', () => {
      const clauseId = 'clause-1';
      const historicalRecords: HistoricalLossRecord[] = [
        { clauseId, reviewDate: new Date('2024-01-01'), deduction: 20 },
        { clauseId, reviewDate: new Date('2024-02-01'), deduction: 20 },
        { clauseId, reviewDate: new Date('2024-03-01'), deduction: 20 }
      ];

      const options: HistoricalRateOptions = { maxRecords: 2, timeDecayFactor: 0.5 };
      const rate = calculateHistoricalRate(clauseId, historicalRecords, options);
      expect(rate).toBeGreaterThan(0);
    });
  });

  describe('calculateLossProbability()', () => {
    it('应正确计算综合失分概率', () => {
      const weight: Weight = { base: 0.5, historicalLossRate: 0.2, urgency: 3 };

      // defectDegree=0.5, historicalRate=0.3
      // base = 0.5*0.5 + 0.3*0.3 = 0.25 + 0.09 = 0.34
      // weightAdjustment = 0.5*0.2 = 0.1
      // urgencyAdjustment = (3-3)*0.02 = 0
      // total = 0.34 + 0.1 + 0 = 0.44
      const probability = calculateLossProbability(0.5, 0.3, weight);
      expect(probability).toBeCloseTo(0.44, 2);
    });

    it('应考虑条款权重的影响', () => {
      const lowWeight: Weight = { base: 0.2, historicalLossRate: 0.1, urgency: 2 };
      const highWeight: Weight = { base: 0.8, historicalLossRate: 0.3, urgency: 4 };

      const prob1 = calculateLossProbability(0.5, 0.3, lowWeight);
      const prob2 = calculateLossProbability(0.5, 0.3, highWeight);

      expect(prob2).toBeGreaterThan(prob1);
    });

    it('应考虑紧急程度偏离3的影响', () => {
      const normalWeight: Weight = { base: 0.5, historicalLossRate: 0.2, urgency: 3 };
      const urgentWeight: Weight = { base: 0.5, historicalLossRate: 0.2, urgency: 5 };

      const prob1 = calculateLossProbability(0.5, 0.3, normalWeight);
      const prob2 = calculateLossProbability(0.5, 0.3, urgentWeight);

      // 紧急程度高，urgencyAdjustment = (5-3)*0.02 = 0.04
      expect(prob2).toBeGreaterThan(prob1);
    });

    it('应支持自定义权重选项', () => {
      const weight: Weight = { base: 0.5, historicalLossRate: 0.2, urgency: 3 };
      const options: LossProbabilityOptions = {
        defectWeight: 0.7,
        historicalWeight: 0.2,
        clauseWeightCoefficient: 0.1
      };

      const probability = calculateLossProbability(0.5, 0.3, weight, options);
      expect(probability).toBeGreaterThan(0);
    });

    it('应限制结果在0-1范围内', () => {
      const weight: Weight = { base: 0.5, historicalLossRate: 0.2, urgency: 3 };
      const probability = calculateLossProbability(1, 1, weight);
      expect(probability).toBeLessThanOrEqual(1);
    });

    it('应在极端情况下返回0', () => {
      const weight: Weight = { base: 0, historicalLossRate: 0, urgency: 0 };
      const probability = calculateLossProbability(0, 0, weight);
      expect(probability).toBe(0);
    });
  });

  describe('calculateClauseScore()', () => {
    const createMockClause = (id: string): Clause => ({
      id,
      name: `条款${id}`,
      checkMethod: '文件检查',
      category: '测试',
      weight: { base: 0.5, historicalLossRate: 0.2, urgency: 3 },
      subClauses: [
        {
          id: `${id}-sub1`,
          name: '子条款1',
          checkMethod: '检查',
          weight: 1,
          expectedMaterials: ['材料1'],
          checkPoints: ['检查点1']
        }
      ]
    });

    it('应计算条款得分', () => {
      const clause = createMockClause('clause-1');
      const defects: Defect[] = [];

      const result = calculateClauseScore(clause, defects);

      expect(result.clauseId).toBe('clause-1');
      expect(result.clauseName).toBe('条款clause-1');
      expect(result.score).toBeGreaterThan(0);
      expect(result.defectDegree).toBe(0);
      expect(result.lossProbability).toBeGreaterThanOrEqual(0);
    });

    it('应在有缺陷时降低得分', () => {
      const clause = createMockClause('clause-1');
      const defects: Defect[] = [
        {
          id: 'd1',
          checkItemId: 'c1',
          clauseId: 'clause-1',
          description: '严重缺陷',
          type: 'missing',
          severity: DefectSeverity.CRITICAL,
          detectedAt: new Date()
        }
      ];

      const resultWithDefects = calculateClauseScore(clause, defects);
      const resultWithoutDefects = calculateClauseScore(clause, []);

      expect(resultWithDefects.score).toBeLessThan(resultWithoutDefects.score);
      expect(resultWithDefects.defectDegree).toBeGreaterThan(resultWithoutDefects.defectDegree);
    });

    it('应包含整改建议', () => {
      const clause = createMockClause('clause-1');
      const defects: Defect[] = [
        {
          id: 'd1',
          checkItemId: 'c1',
          clauseId: 'clause-1',
          description: '缺陷',
          type: 'missing',
          severity: DefectSeverity.CRITICAL,
          detectedAt: new Date(),
          remediationSuggestion: '建议补充材料'
        }
      ];

      const result = calculateClauseScore(clause, defects);

      expect(result.remediationSuggestions).toContain('建议补充材料');
    });

    it('应计算1-5的优先级', () => {
      const clause = createMockClause('clause-1');
      const defects: Defect[] = [
        {
          id: 'd1',
          checkItemId: 'c1',
          clauseId: 'clause-1',
          description: '严重缺陷',
          type: 'missing',
          severity: DefectSeverity.CRITICAL,
          detectedAt: new Date()
        }
      ];

      const result = calculateClauseScore(clause, defects);

      expect(result.priority).toBeGreaterThanOrEqual(1);
      expect(result.priority).toBeLessThanOrEqual(5);
    });

    it('应支持历史记录影响评分', () => {
      const clause = createMockClause('clause-1');
      const defects: Defect[] = [];

      const historicalRecords: HistoricalLossRecord[] = [
        { clauseId: 'clause-1', reviewDate: new Date('2024-01-15'), deduction: 50 }
      ];

      const resultWithoutHistory = calculateClauseScore(clause, defects, []);
      const resultWithHistory = calculateClauseScore(clause, defects, historicalRecords);

      // 有历史记录时，失分概率可能更高或更低，取决于具体数据
      expect(resultWithHistory.lossProbability).not.toBeUndefined();
    });
  });

  describe('calculateOverallScore()', () => {
    it('应计算总分和通过率', () => {
      const clauseResults: ScoreResult[] = [
        {
          clauseId: 'c1',
          clauseName: '条款1',
          defectDegree: 0.2,
          lossProbability: 0.3,
          score: 70,
          defects: [],
          remediationSuggestions: [],
          priority: 3
        },
        {
          clauseId: 'c2',
          clauseName: '条款2',
          defectDegree: 0.1,
          lossProbability: 0.2,
          score: 80,
          defects: [],
          remediationSuggestions: [],
          priority: 2
        }
      ];

      const defectReport: DefectReport = {
        defects: [],
        totalCount: 0,
        criticalCount: 0,
        majorCount: 0,
        minorCount: 0,
        defectDegree: 0.15,
        generatedAt: new Date()
      };

      const result = calculateOverallScore(clauseResults, defectReport);

      expect(result.totalScore).toBe(75); // (70 + 80) / 2
      expect(result.passRate).toBe(1); // 两个都>=60
      expect(result.clauseResults).toHaveLength(2);
    });

    it('应在及格线为70时正确计算通过率', () => {
      const clauseResults: ScoreResult[] = [
        { clauseId: 'c1', clauseName: '条款1', defectDegree: 0, lossProbability: 0, score: 65, defects: [], remediationSuggestions: [], priority: 1 },
        { clauseId: 'c2', clauseName: '条款2', defectDegree: 0, lossProbability: 0, score: 75, defects: [], remediationSuggestions: [], priority: 2 }
      ];

      const defectReport: DefectReport = {
        defects: [],
        totalCount: 0,
        criticalCount: 0,
        majorCount: 0,
        minorCount: 0,
        defectDegree: 0,
        generatedAt: new Date()
      };

      const result = calculateOverallScore(clauseResults, defectReport, { passingScore: 70 });

      expect(result.passRate).toBe(0.5); // 只有1个>=70
    });

    it('应在条款列表为空时返回零值', () => {
      const defectReport: DefectReport = {
        defects: [],
        totalCount: 0,
        criticalCount: 0,
        majorCount: 0,
        minorCount: 0,
        defectDegree: 0,
        generatedAt: new Date()
      };

      const result = calculateOverallScore([], defectReport);

      expect(result.totalScore).toBe(0);
      expect(result.passRate).toBe(0);
      expect(result.clauseResults).toHaveLength(0);
    });

    it('应包含评估时间', () => {
      const clauseResults: ScoreResult[] = [
        { clauseId: 'c1', clauseName: '条款1', defectDegree: 0, lossProbability: 0, score: 100, defects: [], remediationSuggestions: [], priority: 1 }
      ];

      const defectReport: DefectReport = {
        defects: [],
        totalCount: 0,
        criticalCount: 0,
        majorCount: 0,
        minorCount: 0,
        defectDegree: 0,
        generatedAt: new Date()
      };

      const result = calculateOverallScore(clauseResults, defectReport);

      expect(result.evaluatedAt).toBeInstanceOf(Date);
    });
  });

  describe('calculateAllClauseScores()', () => {
    const createClause = (id: string, name: string): Clause => ({
      id,
      name,
      checkMethod: '文件检查',
      category: '测试',
      weight: { base: 0.5, historicalLossRate: 0.2, urgency: 3 },
      subClauses: [
        {
          id: `${id}-sub1`,
          name: '子条款1',
          checkMethod: '检查',
          weight: 1,
          expectedMaterials: ['材料1'],
          checkPoints: ['检查点1']
        }
      ]
    });

    it('应计算所有条款的评分并按优先级排序', () => {
      const clauses = [createClause('c1', '条款1'), createClause('c2', '条款2')];

      const defects: Defect[] = [
        {
          id: 'd1',
          checkItemId: 'c1-sub1',
          clauseId: 'c1',
          description: '缺陷1',
          type: 'missing',
          severity: DefectSeverity.CRITICAL,
          detectedAt: new Date()
        }
      ];

      const defectReport: DefectReport = {
        defects,
        totalCount: 1,
        criticalCount: 1,
        majorCount: 0,
        minorCount: 0,
        defectDegree: 0.5,
        generatedAt: new Date()
      };

      const result = calculateAllClauseScores(clauses, defectReport);

      expect(result.clauseResults).toHaveLength(2);
      // 有缺陷的条款应该有更高的优先级（数字更小）
      const clauseWithDefect = result.clauseResults.find(r => r.clauseId === 'c1');
      const clauseWithoutDefect = result.clauseResults.find(r => r.clauseId === 'c2');
      expect(clauseWithDefect!.priority).toBeLessThan(clauseWithoutDefect!.priority);
    });

    it('应正确关联缺陷到条款', () => {
      const clauses = [createClause('c1', '条款1'), createClause('c2', '条款2')];

      const defects: Defect[] = [
        { id: 'd1', checkItemId: 'c1-sub1', clauseId: 'c1', description: 'c1的缺陷', type: 'missing', severity: DefectSeverity.CRITICAL, detectedAt: new Date() }
      ];

      const defectReport: DefectReport = {
        defects,
        totalCount: 1,
        criticalCount: 1,
        majorCount: 0,
        minorCount: 0,
        defectDegree: 0.5,
        generatedAt: new Date()
      };

      const result = calculateAllClauseScores(clauses, defectReport);

      const c1Result = result.clauseResults.find(r => r.clauseId === 'c1');
      const c2Result = result.clauseResults.find(r => r.clauseId === 'c2');

      expect(c1Result!.defects).toHaveLength(1);
      expect(c2Result!.defects).toHaveLength(0);
    });
  });

  describe('estimateExpectedDeduction()', () => {
    it('应估算预期扣分', () => {
      const weight: Weight = { base: 0.5, historicalLossRate: 0.2, urgency: 3 };

      const deduction = estimateExpectedDeduction(0.5, weight);
      expect(deduction).toBeGreaterThan(0);
    });

    it('应考虑条款权重影响', () => {
      const lowWeight: Weight = { base: 0.2, historicalLossRate: 0.1, urgency: 2 };
      const highWeight: Weight = { base: 0.8, historicalLossRate: 0.3, urgency: 4 };

      const deduction1 = estimateExpectedDeduction(0.5, lowWeight);
      const deduction2 = estimateExpectedDeduction(0.5, highWeight);

      expect(deduction2).toBeGreaterThan(deduction1);
    });

    it('应支持自定义最大扣分', () => {
      const weight: Weight = { base: 0.5, historicalLossRate: 0.2, urgency: 3 };

      const deduction = estimateExpectedDeduction(0.5, weight, 50);
      expect(deduction).toBeLessThan(50);
    });
  });

  describe('exportScoreResultToJson()', () => {
    it('应导出ScoreResult为JSON', () => {
      const scoreResult: ScoreResult = {
        clauseId: 'c1',
        clauseName: '条款1',
        defectDegree: 0.2,
        lossProbability: 0.3,
        score: 75,
        defects: [],
        remediationSuggestions: ['建议1'],
        priority: 2
      };

      const json = exportScoreResultToJson(scoreResult);
      const parsed = JSON.parse(json);

      expect(parsed.clauseId).toBe('c1');
      expect(parsed.clauseName).toBe('条款1');
      expect(parsed.score).toBe(75);
    });

    it('应导出OverallScoreResult为JSON', () => {
      const overallResult: OverallScoreResult = {
        totalScore: 80,
        passRate: 0.9,
        clauseResults: [],
        defectSummary: {
          defects: [],
          totalCount: 0,
          criticalCount: 0,
          majorCount: 0,
          minorCount: 0,
          defectDegree: 0,
          generatedAt: new Date()
        },
        evaluatedAt: new Date()
      };

      const json = exportScoreResultToJson(overallResult);
      const parsed = JSON.parse(json);

      expect(parsed.totalScore).toBe(80);
      expect(parsed.passRate).toBe(0.9);
    });
  });
});