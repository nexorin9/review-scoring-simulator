/**
 * 报告命令模块
 * 提供 HTML 报告生成和导出功能
 */

import * as path from 'path';
import {
  OverallScoreResult,
  DefectReport
} from '../../types';
import {
  generateReport,
  saveReport,
  HtmlReportOptions
} from '../../reporters';
import {
  exportToCsv,
  exportToMarkdown,
  exportToJson,
  generateRemediationItemsFromScores,
  generatePriorityList
} from '../../engine';
import {
  displaySuccess,
  displayError,
  displayInfo,
  displayLine
} from '../ui';

/**
 * 报告命令类
 */
export class ReportCommands {
  /**
   * 生成 HTML 报告
   */
  async generateHtmlReport(
    scoreResult: OverallScoreResult,
    defectReport: DefectReport,
    outputPath: string,
    options: Partial<HtmlReportOptions> = {}
  ): Promise<void> {
    try {
      displayInfo('正在生成 HTML 报告...');

      // 从评分结果生成优先级整改清单
      const items = generateRemediationItemsFromScores(scoreResult.clauseResults);
      const priorityList = generatePriorityList(items);

      const reportOptions: HtmlReportOptions = {
        outputPath,
        includeDefectDetails: options.includeDefectDetails ?? true,
        includeCharts: options.includeCharts ?? true,
        title: options.title || '等级评审模拟评分报告',
        departmentName: options.departmentName,
        reviewDate: options.reviewDate
      };

      const htmlContent = generateReport(scoreResult, priorityList, reportOptions);
      await saveReport(htmlContent, outputPath);

      displaySuccess(`HTML 报告已生成: ${outputPath}`);
    } catch (error) {
      displayError('生成 HTML 报告失败', error as Error);
      throw error;
    }
  }

  /**
   * 导出评估结果到 CSV
   */
  exportScoreToCsv(scoreResult: OverallScoreResult, outputPath: string): void {
    try {
      displayInfo('正在导出评分结果到 CSV...');

      const headers = [
        '条款编号',
        '条款名称',
        '缺陷度',
        '失分概率',
        '得分',
        '优先级',
        '缺陷数',
        '整改建议'
      ];

      const rows = scoreResult.clauseResults.map(r => [
        r.clauseId,
        `"${r.clauseName.replace(/"/g, '""')}"`,
        (r.defectDegree * 100).toFixed(1) + '%',
        (r.lossProbability * 100).toFixed(1) + '%',
        r.score.toString(),
        r.priority.toString(),
        r.defects.length.toString(),
        `"${r.remediationSuggestions.join('; ').replace(/"/g, '""')}"`
      ]);

      const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');

      const fs = require('fs');
      fs.writeFileSync(outputPath, '\uFEFF' + csvContent, 'utf-8');

      displaySuccess(`评分结果已导出: ${outputPath}`);
    } catch (error) {
      displayError('导出 CSV 失败', error as Error);
    }
  }

  /**
   * 导出评估结果到 JSON
   */
  exportScoreToJson(scoreResult: OverallScoreResult, outputPath: string): void {
    try {
      displayInfo('正在导出评分结果到 JSON...');

      const jsonContent = JSON.stringify(scoreResult, null, 2);

      const fs = require('fs');
      fs.writeFileSync(outputPath, jsonContent, 'utf-8');

      displaySuccess(`评分结果已导出: ${outputPath}`);
    } catch (error) {
      displayError('导出 JSON 失败', error as Error);
    }
  }

  /**
   * 导出缺陷报告到 CSV
   */
  exportDefectsToCsv(defectReport: DefectReport, outputPath: string): void {
    try {
      displayInfo('正在导出缺陷报告到 CSV...');

      const headers = [
        '缺陷ID',
        '条款ID',
        '检查项ID',
        '缺陷类型',
        '严重程度',
        '缺陷描述',
        '整改建议',
        '发现时间'
      ];

      const rows = defectReport.defects.map(d => [
        d.id,
        d.clauseId,
        d.checkItemId,
        this.getDefectTypeText(d.type),
        this.getSeverityText(d.severity),
        `"${d.description.replace(/"/g, '""')}"`,
        `"${(d.remediationSuggestion || '').replace(/"/g, '""')}"`,
        new Date(d.detectedAt).toLocaleString('zh-CN')
      ]);

      const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');

      const fs = require('fs');
      fs.writeFileSync(outputPath, '\uFEFF' + csvContent, 'utf-8');

      displaySuccess(`缺陷报告已导出: ${outputPath}`);
    } catch (error) {
      displayError('导出缺陷报告失败', error as Error);
    }
  }

  /**
   * 导出缺陷报告到 JSON
   */
  exportDefectsToJson(defectReport: DefectReport, outputPath: string): void {
    try {
      displayInfo('正在导出缺陷报告到 JSON...');

      const jsonContent = JSON.stringify(defectReport, null, 2);

      const fs = require('fs');
      fs.writeFileSync(outputPath, jsonContent, 'utf-8');

      displaySuccess(`缺陷报告已导出: ${outputPath}`);
    } catch (error) {
      displayError('导出缺陷报告失败', error as Error);
    }
  }

  /**
   * 导出整改清单
   */
  exportRemediationList(
    scoreResult: OverallScoreResult,
    outputPath: string,
    format: 'csv' | 'json' | 'markdown' = 'csv'
  ): void {
    try {
      displayInfo(`正在导出整改清单 (${format.toUpperCase()})...`);

      const items = generateRemediationItemsFromScores(scoreResult.clauseResults);
      const priorityList = generatePriorityList(items);

      let content: string;
      switch (format) {
        case 'csv':
          content = exportToCsv(priorityList);
          break;
        case 'markdown':
          content = exportToMarkdown(priorityList, '等级评审整改清单');
          break;
        case 'json':
          content = exportToJson(priorityList);
          break;
        default:
          throw new Error(`不支持的格式: ${format}`);
      }

      const fs = require('fs');
      fs.writeFileSync(outputPath, format === 'csv' ? '\uFEFF' + content : content, 'utf-8');

      displaySuccess(`整改清单已导出: ${outputPath}`);
    } catch (error) {
      displayError('导出整改清单失败', error as Error);
    }
  }

  /**
   * 打印评估报告摘要
   */
  printSummary(scoreResult: OverallScoreResult, defectReport: DefectReport): void {
    displayLine();
    console.log('  📋 评估报告摘要');
    displayLine();

    console.log('\n  【整体评分】');
    console.log(`  总分: ${scoreResult.totalScore.toFixed(1)}`);
    console.log(`  通过率: ${(scoreResult.passRate * 100).toFixed(1)}%`);
    console.log(`  评审时间: ${new Date(scoreResult.evaluatedAt).toLocaleString('zh-CN')}`);

    if (scoreResult.duration) {
      console.log(`  评估耗时: ${(scoreResult.duration / 1000).toFixed(2)} 秒`);
    }

    console.log('\n  【缺陷统计】');
    console.log(`  缺陷总数: ${defectReport.totalCount}`);
    console.log(`  缺陷度: ${(defectReport.defectDegree * 100).toFixed(1)}%`);
    console.log(`  严重缺陷: ${defectReport.criticalCount}`);
    console.log(`  主要缺陷: ${defectReport.majorCount}`);
    console.log(`  次要缺陷: ${defectReport.minorCount}`);

    console.log('\n  【条款评分分布】');
    const excellent = scoreResult.clauseResults.filter(r => r.score >= 90).length;
    const good = scoreResult.clauseResults.filter(r => r.score >= 70 && r.score < 90).length;
    const pass = scoreResult.clauseResults.filter(r => r.score >= 60 && r.score < 70).length;
    const fail = scoreResult.clauseResults.filter(r => r.score < 60).length;

    console.log(`  优秀 (>=90): ${excellent} 条`);
    console.log(`  良好 (70-89): ${good} 条`);
    console.log(`  及格 (60-69): ${pass} 条`);
    console.log(`  不及格 (<60): ${fail} 条`);

    console.log('\n  【高优先级整改项】');
    const highPriority = scoreResult.clauseResults
      .filter(r => r.priority <= 2)
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 5);

    if (highPriority.length === 0) {
      console.log('  暂无高优先级整改项');
    } else {
      highPriority.forEach((r, idx) => {
        console.log(`  ${idx + 1}. [P${r.priority}] ${r.clauseId} - ${r.clauseName}`);
        console.log(`     失分概率: ${(r.lossProbability * 100).toFixed(1)}% | 得分: ${r.score}`);
      });
    }

    displayLine();
  }

  /**
   * 获取缺陷类型文本
   */
  private getDefectTypeText(type: string): string {
    const typeMap: Record<string, string> = {
      missing: '缺失',
      incomplete: '不完整',
      non_compliant: '不合规',
      time_inconsistency: '时间矛盾',
      content_inconsistency: '内容矛盾'
    };
    return typeMap[type] || type;
  }

  /**
   * 获取严重程度文本
   */
  private getSeverityText(severity: string): string {
    const severityMap: Record<string, string> = {
      critical: '严重',
      major: '主要',
      minor: '次要',
      warning: '警告'
    };
    return severityMap[severity] || severity;
  }
}
