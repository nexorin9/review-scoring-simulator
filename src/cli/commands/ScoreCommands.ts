/**
 * 评分命令模块
 * 提供完整的评估流程和评分计算功能
 */

import {
  ClauseLibrary
} from '../../core/ClauseLibrary';
import {
  Material,
  ScoreResult,
  OverallScoreResult,
  DefectReport
} from '../../types';
import {
  detectDefects,
  generateDefectReport,
  calculateAllClauseScores,
  generateRemediationItemsFromScores,
  generatePriorityList,
  sortByLossProbability,
  exportToCsv,
  exportToMarkdown
} from '../../engine';
import {
  displayResult,
  displaySuccess,
  displayError,
  displayInfo,
  displayProgress,
  displayLine
} from '../ui';

/**
 * 评估配置
 */
export interface EvaluationConfig {
  clauseLibrary: ClauseLibrary;
  materials: Material[];
  passingScore?: number;
  generatePriorityList?: boolean;
  sortBy?: 'loss_probability' | 'weight' | 'urgency';
}

/**
 * 评分命令类
 */
export class ScoreCommands {
  private lastEvaluationResult: OverallScoreResult | null = null;
  private lastDefectReport: DefectReport | null = null;

  /**
   * 执行完整评估流程
   */
  async evaluate(config: EvaluationConfig): Promise<{
    scoreResult: OverallScoreResult;
    defectReport: DefectReport;
  }> {
    const {
      clauseLibrary,
      materials,
      passingScore = 60,
      generatePriorityList: genPriorityList = true
    } = config;

    const startTime = Date.now();

    displayInfo('开始评估流程...');
    displayLine();

    // 步骤 1: 加载条款库
    displayProgress({ total: 5, current: 1, label: '加载条款' });
    const clauses = clauseLibrary.getAllClauses();

    // 步骤 2: 检测材料缺陷
    displayProgress({ total: 5, current: 2, label: '检测缺陷' });
    const allDefects = detectDefects(materials, clauses);

    // 步骤 3: 生成缺陷报告
    displayProgress({ total: 5, current: 3, label: '生成报告' });
    const defectReport = generateDefectReport(allDefects);
    this.lastDefectReport = defectReport;

    // 步骤 4: 计算评分
    displayProgress({ total: 5, current: 4, label: '计算评分' });
    const scoreResult = calculateAllClauseScores(
      clauses,
      defectReport,
      [], // 无历史记录
      { passingScore, detailed: true }
    );

    // 记录评估耗时
    const duration = Date.now() - startTime;
    (scoreResult as any).duration = duration;

    this.lastEvaluationResult = scoreResult;

    // 步骤 5: 完成
    displayProgress({ total: 5, current: 5, label: '完成' });

    console.log('\n');
    displaySuccess('评估完成！');
    displayInfo(`评估耗时: ${(duration / 1000).toFixed(2)} 秒`);

    return { scoreResult, defectReport };
  }

  /**
   * 显示评估摘要
   */
  showSummary(): void {
    if (!this.lastEvaluationResult) {
      displayError('没有可用的评估结果，请先执行评估');
      return;
    }

    const result = this.lastEvaluationResult;

    displayLine();
    console.log('  📊 评估摘要');
    displayLine();
    console.log(`  总分: ${result.totalScore.toFixed(1)}`);
    console.log(`  通过率: ${(result.passRate * 100).toFixed(1)}%`);
    console.log(`  评审时间: ${new Date(result.evaluatedAt).toLocaleString('zh-CN')}`);

    if (result.duration) {
      console.log(`  评估耗时: ${(result.duration / 1000).toFixed(2)} 秒`);
    }

    console.log('');
    console.log(`  条款总数: ${result.clauseResults.length}`);
    console.log(`  缺陷总数: ${result.defectSummary.totalCount}`);

    if (result.defectSummary.criticalCount > 0) {
      console.log(`  ⚠️  严重缺陷: ${result.defectSummary.criticalCount}`);
    }
    if (result.defectSummary.majorCount > 0) {
      console.log(`  ⚠️  主要缺陷: ${result.defectSummary.majorCount}`);
    }

    displayLine();
  }

  /**
   * 显示条款评分列表
   */
  showClauseScores(): void {
    if (!this.lastEvaluationResult) {
      displayError('没有可用的评估结果');
      return;
    }

    const results = this.lastEvaluationResult.clauseResults;

    displayResult('条款评分列表', {
      total: results.length,
      clauses: results.map(r => ({
        id: r.clauseId,
        name: r.clauseName,
        score: r.score,
        lossProbability: (r.lossProbability * 100).toFixed(1) + '%',
        priority: r.priority,
        defectCount: r.defects.length
      }))
    });
  }

  /**
   * 显示缺陷详情
   */
  showDefectDetails(): void {
    if (!this.lastDefectReport) {
      displayError('没有可用的缺陷报告');
      return;
    }

    displayResult('缺陷详情', {
      total: this.lastDefectReport.totalCount,
      critical: this.lastDefectReport.criticalCount,
      major: this.lastDefectReport.majorCount,
      minor: this.lastDefectReport.minorCount,
      defectDegree: (this.lastDefectReport.defectDegree * 100).toFixed(1) + '%',
      defects: this.lastDefectReport.defects.map(d => ({
        id: d.id,
        clauseId: d.clauseId,
        type: d.type,
        severity: d.severity,
        description: d.description,
        suggestion: d.remediationSuggestion || '无'
      }))
    });
  }

  /**
   * 生成整改优先级清单
   */
  generateRemediationList(sortBy: 'loss_probability' | 'weight' | 'urgency' = 'loss_probability'): void {
    if (!this.lastEvaluationResult) {
      displayError('没有可用的评估结果');
      return;
    }

    const items = generateRemediationItemsFromScores(
      this.lastEvaluationResult.clauseResults
    );

    const priorityList = generatePriorityList(items, sortBy);

    displayResult(`整改优先级清单 (按 ${this.getSortMethodText(sortBy)} 排序)`, {
      totalCount: priorityList.totalCount,
      highPriorityCount: priorityList.highPriorityCount,
      items: priorityList.items.map(item => ({
        priority: item.priority,
        clauseId: item.clauseId,
        clauseName: item.clauseName,
        lossProbability: (item.lossProbability * 100).toFixed(1) + '%',
        defect: item.defectDescription,
        suggestion: item.suggestion
      }))
    });
  }

  /**
   * 导出整改清单到 CSV
   */
  exportRemediationListToCsv(filePath: string, sortBy: 'loss_probability' | 'weight' | 'urgency' = 'loss_probability'): void {
    if (!this.lastEvaluationResult) {
      displayError('没有可用的评估结果');
      return;
    }

    const items = generateRemediationItemsFromScores(
      this.lastEvaluationResult.clauseResults
    );

    const priorityList = generatePriorityList(items, sortBy);
    const csvContent = exportToCsv(priorityList);

    try {
      const fs = require('fs');
      fs.writeFileSync(filePath, '\uFEFF' + csvContent, 'utf-8');
      displaySuccess(`整改清单已导出: ${filePath}`);
    } catch (error) {
      displayError('导出失败', error as Error);
    }
  }

  /**
   * 导出整改清单到 Markdown
   */
  exportRemediationListToMarkdown(filePath: string, sortBy: 'loss_probability' | 'weight' | 'urgency' = 'loss_probability'): void {
    if (!this.lastEvaluationResult) {
      displayError('没有可用的评估结果');
      return;
    }

    const items = generateRemediationItemsFromScores(
      this.lastEvaluationResult.clauseResults
    );

    const priorityList = generatePriorityList(items, sortBy);
    const markdownContent = exportToMarkdown(priorityList, '等级评审整改优先级清单');

    try {
      const fs = require('fs');
      fs.writeFileSync(filePath, markdownContent, 'utf-8');
      displaySuccess(`整改清单已导出: ${filePath}`);
    } catch (error) {
      displayError('导出失败', error as Error);
    }
  }

  /**
   * 获取高风险条款（失分概率 > 阈值）
   */
  showHighRiskClauses(threshold: number = 0.5): void {
    if (!this.lastEvaluationResult) {
      displayError('没有可用的评估结果');
      return;
    }

    const highRisk = this.lastEvaluationResult.clauseResults.filter(
      r => r.lossProbability >= threshold
    );

    if (highRisk.length === 0) {
      displayInfo(`没有失分概率 >= ${(threshold * 100).toFixed(0)}% 的条款`);
      return;
    }

    displayResult(`高风险条款 (失分概率 >= ${(threshold * 100).toFixed(0)}%)`, {
      total: highRisk.length,
      clauses: highRisk.map(r => ({
        id: r.clauseId,
        name: r.clauseName,
        lossProbability: (r.lossProbability * 100).toFixed(1) + '%',
        score: r.score,
        priority: r.priority
      }))
    });
  }

  /**
   * 获取最后一个评估结果
   */
  getLastResult(): OverallScoreResult | null {
    return this.lastEvaluationResult;
  }

  /**
   * 获取最后一个缺陷报告
   */
  getLastDefectReport(): DefectReport | null {
    return this.lastDefectReport;
  }

  /**
   * 获取排序方式文本
   */
  private getSortMethodText(sortBy: 'loss_probability' | 'weight' | 'urgency'): string {
    const map = {
      loss_probability: '失分概率',
      weight: '条款权重',
      urgency: '紧急程度'
    };
    return map[sortBy];
  }
}
