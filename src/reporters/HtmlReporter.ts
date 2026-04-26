/**
 * HTML 报告生成器
 * 实现 HTML 可视化报告生成：条款缺陷、整改建议、优先级图表
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  OverallScoreResult,
  ScoreResult,
  PriorityList,
  RemediationItem,
  DefectSeverity,
  Defect
} from '../types';

/**
 * HTML 报告生成选项
 */
export interface HtmlReportOptions {
  /** 报告标题 */
  title?: string;
  /** 科室名称 */
  departmentName?: string;
  /** 评审日期 */
  reviewDate?: Date;
  /** 是否包含详细缺陷信息 */
  includeDefectDetails?: boolean;
  /** 是否包含图表 */
  includeCharts?: boolean;
  /** CSS 样式（可选，自定义样式） */
  customCss?: string;
  /** 输出文件路径 */
  outputPath?: string;
}

/**
 * 默认 CSS 样式
 */
const DEFAULT_CSS = `
  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    font-size: 14px;
    line-height: 1.6;
    color: #333;
    background-color: #f5f5f5;
    padding: 20px;
  }

  .container {
    max-width: 1200px;
    margin: 0 auto;
    background-color: #fff;
    border-radius: 8px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    overflow: hidden;
  }

  .header {
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    padding: 30px 40px;
  }

  .header h1 {
    font-size: 24px;
    margin-bottom: 10px;
  }

  .header .meta {
    display: flex;
    gap: 20px;
    font-size: 13px;
    opacity: 0.9;
  }

  .summary-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 20px;
    padding: 30px 40px;
    background-color: #f8f9fa;
    border-bottom: 1px solid #e9ecef;
  }

  .card {
    background: white;
    border-radius: 8px;
    padding: 20px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }

  .card-label {
    font-size: 12px;
    color: #6c757d;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 8px;
  }

  .card-value {
    font-size: 28px;
    font-weight: 700;
    color: #212529;
  }

  .card-value.pass { color: #28a745; }
  .card-value.fail { color: #dc3545; }
  .card-value.warning { color: #ffc107; }

  .section {
    padding: 30px 40px;
    border-bottom: 1px solid #e9ecef;
  }

  .section:last-child {
    border-bottom: none;
  }

  .section-title {
    font-size: 18px;
    font-weight: 600;
    color: #212529;
    margin-bottom: 20px;
    padding-bottom: 10px;
    border-bottom: 2px solid #667eea;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 20px;
  }

  th, td {
    padding: 12px 15px;
    text-align: left;
    border-bottom: 1px solid #e9ecef;
  }

  th {
    background-color: #f8f9fa;
    font-weight: 600;
    color: #495057;
    font-size: 13px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  tr:hover {
    background-color: #f8f9fa;
  }

  .priority-badge {
    display: inline-block;
    padding: 4px 10px;
    border-radius: 12px;
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
  }

  .priority-1 { background-color: #dc3545; color: white; }
  .priority-2 { background-color: #fd7e14; color: white; }
  .priority-3 { background-color: #ffc107; color: #212529; }
  .priority-4 { background-color: #28a745; color: white; }
  .priority-5 { background-color: #6c757d; color: white; }

  .severity-badge {
    display: inline-block;
    padding: 3px 8px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 600;
  }

  .severity-critical { background-color: #dc3545; color: white; }
  .severity-major { background-color: #fd7e14; color: white; }
  .severity-minor { background-color: #ffc107; color: #212529; }
  .severity-warning { background-color: #17a2b8; color: white; }

  .defect-list {
    list-style: none;
    padding: 0;
  }

  .defect-item {
    background-color: #f8f9fa;
    border-left: 3px solid #dc3545;
    padding: 10px 15px;
    margin-bottom: 10px;
    border-radius: 0 4px 4px 0;
  }

  .defect-item.critical { border-left-color: #dc3545; }
  .defect-item.major { border-left-color: #fd7e14; }
  .defect-item.minor { border-left-color: #ffc107; }
  .defect-item.warning { border-left-color: #17a2b8; }

  .chart-container {
    background-color: #fff;
    border: 1px solid #e9ecef;
    border-radius: 8px;
    padding: 20px;
    margin-bottom: 20px;
  }

  .chart-title {
    font-size: 14px;
    font-weight: 600;
    color: #495057;
    margin-bottom: 15px;
  }

  .progress-bar {
    height: 24px;
    background-color: #e9ecef;
    border-radius: 12px;
    overflow: hidden;
    position: relative;
  }

  .progress-fill {
    height: 100%;
    border-radius: 12px;
    transition: width 0.3s ease;
  }

  .progress-fill.pass { background: linear-gradient(90deg, #28a745, #20c997); }
  .progress-fill.fail { background: linear-gradient(90deg, #dc3545, #ff6b6b); }

  .progress-label {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 12px;
    font-weight: 600;
    color: #495057;
  }

  .empty-state {
    text-align: center;
    padding: 40px;
    color: #6c757d;
  }

  .empty-state .icon {
    font-size: 48px;
    margin-bottom: 10px;
  }

  .footer {
    background-color: #f8f9fa;
    padding: 20px 40px;
    text-align: center;
    font-size: 12px;
    color: #6c757d;
  }
`;

/**
 * 生成报告头部
 * @param options 报告选项
 * @returns HTML 头部字符串
 */
export function generateHeader(options: HtmlReportOptions): string {
  const {
    title = '等级评审模拟评分报告',
    departmentName = '未知科室',
    reviewDate = new Date()
  } = options;

  const formattedDate = formatDate(reviewDate);

  return `
    <div class="header">
      <h1>${escapeHtml(title)}</h1>
      <div class="meta">
        <span>科室：${escapeHtml(departmentName)}</span>
        <span>评审日期：${formattedDate}</span>
        <span>生成时间：${formatDate(new Date())}</span>
      </div>
    </div>
  `;
}

/**
 * 生成概览卡片
 * @param overallResult 整体评分结果
 * @returns HTML 概览卡片字符串
 */
export function generateSummaryCards(overallResult: OverallScoreResult): string {
  const passRatePercent = (overallResult.passRate * 100).toFixed(1);
  const totalDefects = overallResult.defectSummary.totalCount;
  const criticalDefects = overallResult.defectSummary.criticalCount;
  const majorDefects = overallResult.defectSummary.majorCount;

  const scoreClass = overallResult.totalScore >= 60 ? 'pass' : 'fail';
  const passRateClass = overallResult.passRate >= 0.6 ? 'pass' : 'fail';

  return `
    <div class="summary-cards">
      <div class="card">
        <div class="card-label">总分</div>
        <div class="card-value ${scoreClass}">${overallResult.totalScore.toFixed(1)}</div>
      </div>
      <div class="card">
        <div class="card-label">通过率</div>
        <div class="card-value ${passRateClass}">${passRatePercent}%</div>
      </div>
      <div class="card">
        <div class="card-label">缺陷总数</div>
        <div class="card-value">${totalDefects}</div>
      </div>
      <div class="card">
        <div class="card-label">严重/主要缺陷</div>
        <div class="card-value warning">${criticalDefects}/${majorDefects}</div>
      </div>
    </div>
  `;
}

/**
 * 生成条款缺陷表格
 * @param overallResult 整体评分结果
 * @param includeDetails 是否包含详细缺陷信息
 * @returns HTML 条款表格字符串
 */
export function generateClauseTable(
  overallResult: OverallScoreResult,
  includeDetails: boolean = true
): string {
  if (overallResult.clauseResults.length === 0) {
    return `
      <div class="empty-state">
        <div class="icon">📋</div>
        <p>暂无条款评分数据</p>
      </div>
    `;
  }

  let tableRows = '';

  for (const result of overallResult.clauseResults) {
    const priorityClass = `priority-${result.priority}`;
    const scoreClass = result.score >= 60 ? 'pass' : 'fail';

    // 缺陷列表
    let defectDetails = '';
    if (includeDetails && result.defects.length > 0) {
      defectDetails = result.defects.map(defect => {
        const severityClass = `severity-${defect.severity}`;
        return `
          <li class="defect-item ${defect.severity}">
            <strong>${escapeHtml(defect.description)}</strong>
            ${defect.remediationSuggestion ? `<br><span style="color: #6c757d;">整改建议：${escapeHtml(defect.remediationSuggestion)}</span>` : ''}
          </li>
        `;
      }).join('');
    }

    tableRows += `
      <tr>
        <td><strong>${escapeHtml(result.clauseId)}</strong></td>
        <td>${escapeHtml(result.clauseName)}</td>
        <td><span class="priority-badge ${priorityClass}">${getPriorityText(result.priority)}</span></td>
        <td class="${scoreClass}" style="font-weight: 600;">${result.score.toFixed(1)}</td>
        <td>${(result.lossProbability * 100).toFixed(1)}%</td>
        <td>${result.defects.length}</td>
      </tr>
      ${includeDetails && result.defects.length > 0 ? `
        <tr>
          <td colspan="6" style="padding-top: 0; padding-bottom: 15px;">
            <ul class="defect-list">
              ${defectDetails}
            </ul>
          </td>
        </tr>
      ` : ''}
    `;
  }

  return `
    <table>
      <thead>
        <tr>
          <th>条款编号</th>
          <th>条款名称</th>
          <th>优先级</th>
          <th>得分</th>
          <th>失分概率</th>
          <th>缺陷数</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
    </table>
  `;
}

/**
 * 生成优先级图表（SVG）
 * @param overallResult 整体评分结果
 * @returns HTML 图表字符串
 */
export function generatePriorityChart(overallResult: OverallScoreResult): string {
  // 按优先级分组统计
  const priorityStats = [
    { priority: 1, label: '紧急', count: 0, color: '#dc3545' },
    { priority: 2, label: '高', count: 0, color: '#fd7e14' },
    { priority: 3, label: '中', count: 0, color: '#ffc107' },
    { priority: 4, label: '低', count: 0, color: '#28a745' },
    { priority: 5, label: '最低', count: 0, color: '#6c757d' }
  ];

  for (const result of overallResult.clauseResults) {
    const stat = priorityStats.find(s => s.priority === result.priority);
    if (stat) {
      stat.count++;
    }
  }

  const total = priorityStats.reduce((sum, s) => sum + s.count, 0);
  const chartHeight = 200;
  const barWidth = 50;
  const chartWidth = priorityStats.length * (barWidth + 20) + 40;

  let bars = '';
  let legend = '';

  priorityStats.forEach((stat, index) => {
    const barHeight = total > 0 ? (stat.count / total) * (chartHeight - 40) : 0;
    const x = 20 + index * (barWidth + 20);
    const y = chartHeight - 30 - barHeight;

    bars += `
      <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" fill="${stat.color}" rx="4">
        <animate attributeName="height" from="0" to="${barHeight}" dur="0.5s" fill="freeze"/>
        <animate attributeName="y" from="${chartHeight - 30}" to="${y}" dur="0.5s" fill="freeze"/>
      </rect>
      <text x="${x + barWidth / 2}" y="${chartHeight - 10}" text-anchor="middle" fill="#495057" font-size="12">${stat.label}</text>
      <text x="${x + barWidth / 2}" y="${y - 8}" text-anchor="middle" fill="#212529" font-size="14" font-weight="bold">${stat.count}</text>
    `;

    legend += `
      <div style="display: flex; align-items: center; gap: 8px; margin: 5px 0;">
        <div style="width: 16px; height: 16px; background-color: ${stat.color}; border-radius: 4px;"></div>
        <span>${stat.label}：${stat.count} 项</span>
      </div>
    `;
  });

  return `
    <div class="chart-container">
      <div class="chart-title">整改优先级分布</div>
      <svg width="${chartWidth}" height="${chartHeight}" style="display: block; margin: 0 auto;">
        ${bars}
      </svg>
      <div style="display: flex; justify-content: center; gap: 20px; margin-top: 15px;">
        ${legend}
      </div>
    </div>
  `;
}

/**
 * 生成得分分布图
 * @param overallResult 整体评分结果
 * @returns HTML 得分分布图字符串
 */
export function generateScoreDistributionChart(overallResult: OverallScoreResult): string {
  // 按得分区间分组
  const ranges = [
    { min: 90, max: 100, label: '90-100', color: '#28a745' },
    { min: 80, max: 89, label: '80-89', color: '#20c997' },
    { min: 70, max: 79, label: '70-79', color: '#17a2b8' },
    { min: 60, max: 69, label: '60-69', color: '#ffc107' },
    { min: 0, max: 59, label: '<60', color: '#dc3545' }
  ];

  const stats = ranges.map(r => ({
    ...r,
    count: overallResult.clauseResults.filter(
      c => c.score >= r.min && c.score < r.max
    ).length
  }));

  const maxCount = Math.max(...stats.map(s => s.count), 1);
  const chartHeight = 160;
  const barWidth = 60;
  const chartWidth = stats.length * (barWidth + 30) + 40;

  let bars = '';
  stats.forEach((stat, index) => {
    const barHeight = (stat.count / maxCount) * (chartHeight - 40);
    const x = 20 + index * (barWidth + 30);
    const y = chartHeight - 30 - barHeight;

    bars += `
      <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" fill="${stat.color}" rx="4">
        <animate attributeName="height" from="0" to="${barHeight}" dur="0.5s" fill="freeze"/>
        <animate attributeName="y" from="${chartHeight - 30}" to="${y}" dur="0.5s" fill="freeze"/>
      </rect>
      <text x="${x + barWidth / 2}" y="${chartHeight - 10}" text-anchor="middle" fill="#495057" font-size="11">${stat.label}</text>
      <text x="${x + barWidth / 2}" y="${y - 8}" text-anchor="middle" fill="#212529" font-size="14" font-weight="bold">${stat.count}</text>
    `;
  });

  return `
    <div class="chart-container">
      <div class="chart-title">条款得分分布</div>
      <svg width="${chartWidth}" height="${chartHeight}" style="display: block; margin: 0 auto;">
        ${bars}
      </svg>
    </div>
  `;
}

/**
 * 生成整体评分进度条
 * @param overallResult 整体评分结果
 * @returns HTML 进度条字符串
 */
export function generateOverallProgressBar(overallResult: OverallScoreResult): string {
  const scorePercent = overallResult.totalScore;
  const fillClass = overallResult.totalScore >= 60 ? 'pass' : 'fail';

  return `
    <div class="chart-container">
      <div class="chart-title">整体评分进度</div>
      <div class="progress-bar">
        <div class="progress-fill ${fillClass}" style="width: ${scorePercent}%;"></div>
        <span class="progress-label">${overallResult.totalScore.toFixed(1)} / 100</span>
      </div>
      <div style="display: flex; justify-content: space-between; margin-top: 8px; font-size: 12px; color: #6c757d;">
        <span>0</span>
        <span>及格线：60</span>
        <span>100</span>
      </div>
    </div>
  `;
}

/**
 * 生成整改行动清单
 * @param priorityList 优先级整改清单
 * @returns HTML 整改清单字符串
 */
export function generateActionList(priorityList: PriorityList): string {
  if (priorityList.items.length === 0) {
    return `
      <div class="empty-state">
        <div class="icon">✅</div>
        <p>暂无待整改项目</p>
      </div>
    `;
  }

  let items = '';

  for (const item of priorityList.items) {
    const priorityClass = `priority-${item.priority}`;
    const statusClass = getStatusClass(item.status);

    items += `
      <div style="background-color: #f8f9fa; border-radius: 8px; padding: 15px; margin-bottom: 15px; border-left: 4px solid ${getPriorityColor(item.priority)};">
        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 10px;">
          <div>
            <span class="priority-badge ${priorityClass}">${getPriorityText(item.priority)}</span>
            <strong style="margin-left: 10px; font-size: 15px;">${escapeHtml(item.clauseId)} - ${escapeHtml(item.clauseName)}</strong>
          </div>
          <span class="severity-badge ${statusClass}">${getStatusText(item.status)}</span>
        </div>
        <div style="margin-bottom: 8px;">
          <strong style="color: #dc3545;">缺陷：</strong>${escapeHtml(item.defectDescription)}
        </div>
        <div style="margin-bottom: 8px;">
          <strong style="color: #28a745;">建议：</strong>${escapeHtml(item.suggestion)}
        </div>
        <div style="display: flex; gap: 20px; font-size: 12px; color: #6c757d;">
          <span>失分概率：${(item.lossProbability * 100).toFixed(1)}%</span>
          <span>紧急程度：${item.urgency}/5</span>
          ${item.deadline ? `<span>截止日期：${formatDate(item.deadline)}</span>` : ''}
        </div>
      </div>
    `;
  }

  return items;
}

/**
 * 生成完整 HTML 报告
 * @param overallResult 整体评分结果
 * @param priorityList 优先级整改清单
 * @param options 报告选项
 * @returns 完整 HTML 字符串
 */
export function generateReport(
  overallResult: OverallScoreResult,
  priorityList: PriorityList,
  options: HtmlReportOptions = {}
): string {
  const {
    title = '等级评审模拟评分报告',
    departmentName = '未知科室',
    reviewDate = new Date(),
    includeDefectDetails = true,
    includeCharts = true,
    customCss = ''
  } = options;

  const css = customCss || DEFAULT_CSS;

  let html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>${css}</style>
</head>
<body>
  <div class="container">
    ${generateHeader({ title, departmentName, reviewDate })}
    ${generateSummaryCards(overallResult)}

    <div class="section">
      <h2 class="section-title">📊 评分概览</h2>
      ${generateOverallProgressBar(overallResult)}
      ${includeCharts ? generateScoreDistributionChart(overallResult) : ''}
    </div>

    <div class="section">
      <h2 class="section-title">📋 条款缺陷详情</h2>
      ${generateClauseTable(overallResult, includeDefectDetails)}
    </div>

    ${includeCharts ? `
    <div class="section">
      <h2 class="section-title">📈 优先级分布</h2>
      ${generatePriorityChart(overallResult)}
    </div>
    ` : ''}

    <div class="section">
      <h2 class="section-title">🔧 整改行动清单</h2>
      <p style="margin-bottom: 15px; color: #6c757d;">
        共 ${priorityList.totalCount} 项待整改，其中 <strong style="color: #dc3545;">高优先级 ${priorityList.highPriorityCount} 项</strong>需优先处理。
      </p>
      ${generateActionList(priorityList)}
    </div>

    <div class="footer">
      <p>本报告由评审现场模拟评分系统自动生成</p>
      <p>生成时间：${formatDateTime(new Date())}</p>
    </div>
  </div>
</body>
</html>`;

  return html;
}

/**
 * 保存 HTML 报告到文件
 * @param html HTML 内容
 * @param filePath 文件路径
 */
export function saveReport(html: string, filePath: string): void {
  // 确保目录存在
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(filePath, html, 'utf-8');
}

// ============ 辅助函数 ============

/**
 * HTML 特殊字符转义
 */
function escapeHtml(text: string): string {
  if (!text) return '';
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}

/**
 * 格式化日期
 */
function formatDate(date: Date): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 格式化日期时间
 */
function formatDateTime(date: Date): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

/**
 * 获取优先级文本
 */
function getPriorityText(priority: number): string {
  const map: Record<number, string> = {
    1: '紧急',
    2: '高',
    3: '中',
    4: '低',
    5: '最低'
  };
  return map[priority] || `${priority}`;
}

/**
 * 获取优先级颜色
 */
function getPriorityColor(priority: number): string {
  const map: Record<number, string> = {
    1: '#dc3545',
    2: '#fd7e14',
    3: '#ffc107',
    4: '#28a745',
    5: '#6c757d'
  };
  return map[priority] || '#6c757d';
}

/**
 * 获取状态文本
 */
function getStatusText(status: RemediationItem['status']): string {
  const map: Record<string, string> = {
    pending: '待整改',
    in_progress: '整改中',
    completed: '已整改',
    verified: '已验收'
  };
  return map[status] || status;
}

/**
 * 获取状态样式类
 */
function getStatusClass(status: RemediationItem['status']): string {
  const map: Record<string, string> = {
    pending: 'severity-warning',
    in_progress: 'severity-major',
    completed: 'severity-minor',
    verified: 'severity-critical'
  };
  return map[status] || 'severity-warning';
}
