/**
 * 评审条款数据模型
 * 定义等级评审模拟评分系统的核心类型和接口
 */

/**
 * 评审条款状态
 */
export enum ClauseStatus {
  PASS = 'pass',           // 通过
  FAIL = 'fail',           // 不通过
  PARTIAL = 'partial',     // 部分通过
  NOT_APPLICABLE = 'not_applicable'  // 不适用
}

/**
 * 检查项状态
 */
export enum CheckItemStatus {
  COMPLETE = 'complete',   // 完成
  INCOMPLETE = 'incomplete', // 未完成
  MISSING = 'missing',       // 缺失
  NON_COMPLIANT = 'non_compliant'  // 不合规
}

/**
 * 提交状态
 */
export enum SubmissionStatus {
  SUBMITTED = 'submitted',     // 已提交
  NOT_SUBMITTED = 'not_submitted',  // 未提交
  PARTIAL = 'partial',         // 部分提交
  EXPIRED = 'expired'           // 已过期
}

/**
 * 缺陷严重程度
 */
export enum DefectSeverity {
  CRITICAL = 'critical',   // 严重
  MAJOR = 'major',         // 主要
  MINOR = 'minor',         // 次要
  WARNING = 'warning'       // 警告
}

/**
 * 评审条款权重
 */
export interface Weight {
  /** 基础权重 (0-1) */
  base: number;
  /** 历史失分率 (0-1) */
  historicalLossRate: number;
  /** 紧急程度 (1-5) */
  urgency: number;
  /** 条款类别权重 */
  category?: string;
}

/**
 * 子条款
 */
export interface SubClause {
  /** 子条款编号 */
  id: string;
  /** 子条款名称 */
  name: string;
  /** 检查方法 */
  checkMethod: string;
  /** 权重 */
  weight: number;
  /** 期望材料 */
  expectedMaterials: string[];
  /** 检查要点 */
  checkPoints: string[];
}

/**
 * 评审条款
 */
export interface Clause {
  /** 条款编号 (如 "1.1.1") */
  id: string;
  /** 条款名称 */
  name: string;
  /** 检查方法 */
  checkMethod: string;
  /** 评审类别 (如 "医疗质量管理"、"护理管理") */
  category: string;
  /** 权重配置 */
  weight: Weight;
  /** 子条款数组 */
  subClauses: SubClause[];
  /** 状态 */
  status?: ClauseStatus;
  /** 备注 */
  remarks?: string;
}

/**
 * 检查项
 */
export interface CheckItem {
  /** 检查项ID */
  id: string;
  /** 对应条款ID */
  clauseId: string;
  /** 对应子条款ID */
  subClauseId?: string;
  /** 检查内容描述 */
  description: string;
  /** 期望材料列表 */
  expectedMaterials: string[];
  /** 检查要点 */
  checkPoints: string[];
  /** 状态 */
  status: CheckItemStatus;
}

/**
 * 材料文件
 */
export interface MaterialFile {
  /** 文件名 */
  filename: string;
  /** 文件路径 */
  filepath: string;
  /** 文件大小 (字节) */
  size?: number;
  /** 提交时间 */
  submittedAt?: Date;
  /** 修改时间 */
  modifiedAt?: Date;
}

/**
 * 材料
 */
export interface Material {
  /** 材料名称 */
  name: string;
  /** 材料描述 */
  description?: string;
  /** 文件路径 */
  filepath?: string;
  /** 关联的检查项ID列表 */
  relatedCheckItemIds: string[];
  /** 提交状态 */
  submissionStatus: SubmissionStatus;
  /** 缺陷描述 */
  defectDescription?: string;
  /** 缺陷严重程度 */
  defectSeverity?: DefectSeverity;
  /** 提交时间 */
  submittedAt?: Date;
  /** 文件信息 */
  file?: MaterialFile;
}

/**
 * 缺陷信息
 */
export interface Defect {
  /** 缺陷ID */
  id: string;
  /** 关联的检查项ID */
  checkItemId: string;
  /** 关联的条款ID */
  clauseId: string;
  /** 缺陷描述 */
  description: string;
  /** 缺陷类型 */
  type: 'missing' | 'incomplete' | 'non_compliant' | 'time_inconsistency' | 'content_inconsistency';
  /** 严重程度 */
  severity: DefectSeverity;
  /** 发现时间 */
  detectedAt: Date;
  /** 整改建议 */
  remediationSuggestion?: string;
}

/**
 * 缺陷报告
 */
export interface DefectReport {
  /** 缺陷列表 */
  defects: Defect[];
  /** 缺陷总数 */
  totalCount: number;
  /** 严重缺陷数 */
  criticalCount: number;
  /** 主要缺陷数 */
  majorCount: number;
  /** 次要缺陷数 */
  minorCount: number;
  /** 缺陷度 (0-1) */
  defectDegree: number;
  /** 生成时间 */
  generatedAt: Date;
}

/**
 * 评分结果
 */
export interface ScoreResult {
  /** 条款ID */
  clauseId: string;
  /** 条款名称 */
  clauseName: string;
  /** 缺陷度 (0-1) */
  defectDegree: number;
  /** 失分概率 (0-1) */
  lossProbability: number;
  /** 得分 (0-100) */
  score: number;
  /** 缺陷列表 */
  defects: Defect[];
  /** 整改建议 */
  remediationSuggestions: string[];
  /** 优先级 (1-5, 1为最高) */
  priority: number;
}

/**
 * 整体评分结果
 */
export interface OverallScoreResult {
  /** 总分 (0-100) */
  totalScore: number;
  /** 通过率 (0-1) */
  passRate: number;
  /** 条款评分结果列表 */
  clauseResults: ScoreResult[];
  /** 缺陷汇总 */
  defectSummary: DefectReport;
  /** 评审时间 */
  evaluatedAt: Date;
  /** 评审持续时间 (毫秒) */
  duration?: number;
}

/**
 * 整改清单项
 */
export interface RemediationItem {
  /** 条款ID */
  clauseId: string;
  /** 条款名称 */
  clauseName: string;
  /** 缺陷描述 */
  defectDescription: string;
  /** 整改建议 */
  suggestion: string;
  /** 优先级 */
  priority: number;
  /** 紧急程度 */
  urgency: number;
  /** 截止日期 */
  deadline?: Date;
  /** 失分概率 */
  lossProbability: number;
  /** 状态 */
  status: 'pending' | 'in_progress' | 'completed' | 'verified';
}

/**
 * 整改优先级清单
 */
export interface PriorityList {
  /** 整改项目列表 */
  items: RemediationItem[];
  /** 总数 */
  totalCount: number;
  /** 高优先级数量 */
  highPriorityCount: number;
  /** 生成时间 */
  generatedAt: Date;
}

/**
 * 评审配置
 */
export interface ReviewConfig {
  /** 评审类型 (如 "等级评审", "飞行检查") */
  reviewType: string;
  /** 评审级别 (如 "三级甲等", "二级甲等") */
  reviewLevel?: string;
  /** 评审日期 */
  reviewDate: Date;
  /** 科室名称 */
  departmentName?: string;
  /** 条款库路径 */
  clauseLibraryPath: string;
  /** 材料目录路径 */
  materialsPath: string;
  /** 输出目录路径 */
  outputPath: string;
  /** 是否生成HTML报告 */
  generateHtmlReport: boolean;
  /** 是否生成CSV整改清单 */
  generateCsvReport: boolean;
}

/**
 * 历史扣分记录
 */
export interface HistoricalLossRecord {
  /** 条款ID */
  clauseId: string;
  /** 评审日期 */
  reviewDate: Date;
  /** 扣分值 */
  deduction: number;
  /** 扣分原因 */
  reason?: string;
  /** 评审类型 */
  reviewType?: string;
}

/**
 * 导出格式类型
 */
export type ExportFormat = 'json' | 'csv' | 'html' | 'markdown';

/**
 * 报告生成选项
 */
export interface ReportOptions {
  /** 输出格式 */
  format: ExportFormat;
  /** 输出路径 */
  outputPath: string;
  /** 是否包含详细缺陷信息 */
  includeDefectDetails: boolean;
  /** 是否包含图表 */
  includeCharts: boolean;
  /** 报告标题 */
  title?: string;
}
