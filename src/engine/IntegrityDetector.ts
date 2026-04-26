/**
 * 材料完整性检测规则引擎
 * 实现材料完整性检测规则：文件存在性、时间逻辑、内容自洽性检测
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  Material,
  Defect,
  DefectSeverity,
  DefectReport,
  Clause,
  CheckItem
} from '../types';

/**
 * 检测选项
 */
export interface IntegrityCheckOptions {
  /** 评审日期（用于时间逻辑检测） */
  reviewDate?: Date;
  /** 是否检测文件存在性 */
  checkFileExists?: boolean;
  /** 是否检测时间逻辑 */
  checkTimeConsistency?: boolean;
  /** 是否检测内容自洽性 */
  checkContentConsistency?: boolean;
  /** 是否递归检查子目录 */
  recursive?: boolean;
  /** 基础目录（用于解析相对文件路径） */
  baseDir?: string;
}

/**
 * 完整性检测结果
 */
export interface IntegrityCheckResult {
  /** 是否通过检测 */
  passed: boolean;
  /** 缺陷列表 */
  defects: Defect[];
  /** 检测详情 */
  details: {
    fileCheck: FileCheckResult;
    timeCheck: TimeCheckResult;
    contentCheck: ContentCheckResult;
  };
}

/**
 * 文件检查结果
 */
export interface FileCheckResult {
  /** 总材料数 */
  total: number;
  /** 存在数量 */
  exists: number;
  /** 缺失数量 */
  missing: number;
  /** 缺失材料列表 */
  missingMaterials: Material[];
}

/**
 * 时间检查结果
 */
export interface TimeCheckResult {
  /** 总材料数 */
  total: number;
  /** 通过数量 */
  passed: number;
  /** 问题数量 */
  issues: number;
  /** 时间矛盾列表 */
  timeInconsistencies: TimeInconsistency[];
}

/**
 * 时间矛盾信息
 */
export interface TimeInconsistency {
  /** 材料名称 */
  materialName: string;
  /** 矛盾类型 */
  type: 'future_date' | 'time_inversion' | 'time_gap' | 'missing_date';
  /** 描述 */
  description: string;
  /** 相关时间 */
  relatedTimes: { label: string; date: Date | undefined }[];
}

/**
 * 内容检查结果
 */
export interface ContentCheckResult {
  /** 总材料数 */
  total: number;
  /** 通过数量 */
  passed: number;
  /** 问题数量 */
  issues: number;
  /** 内容矛盾列表 */
  contentInconsistencies: ContentInconsistency[];
}

/**
 * 内容矛盾信息
 */
export interface ContentInconsistency {
  /** 材料A名称 */
  materialAName: string;
  /** 材料B名称 */
  materialBName: string;
  /** 矛盾类型 */
  type: 'data_mismatch' | 'value_conflict' | 'missing_field';
  /** 描述 */
  description: string;
  /** 具体矛盾数据 */
  conflictingData?: {
    field: string;
    valueA: any;
    valueB: any;
  };
}

/**
 * 检测文件是否存在
 * @param materials 材料列表
 * @param baseDir 基础目录
 * @returns 文件检查结果
 */
export function checkFileExists(
  materials: Material[],
  baseDir?: string
): FileCheckResult {
  const result: FileCheckResult = {
    total: materials.length,
    exists: 0,
    missing: 0,
    missingMaterials: []
  };

  for (const material of materials) {
    if (!material.filepath) {
      result.missing++;
      result.missingMaterials.push(material);
      continue;
    }

    const filePath = baseDir
      ? path.join(baseDir, material.filepath)
      : material.filepath;

    if (fs.existsSync(filePath)) {
      result.exists++;
    } else {
      result.missing++;
      result.missingMaterials.push(material);
    }
  }

  return result;
}

/**
 * 检测时间逻辑矛盾
 * @param materials 材料列表
 * @param reviewDate 评审日期
 * @returns 时间检查结果
 */
export function checkTimeConsistency(
  materials: Material[],
  reviewDate: Date = new Date()
): TimeCheckResult {
  const result: TimeCheckResult = {
    total: materials.length,
    passed: 0,
    issues: 0,
    timeInconsistencies: []
  };

  for (const material of materials) {
    const inconsistencies: TimeInconsistency[] = [];
    const times: { label: string; date: Date | undefined }[] = [];

    // 收集材料相关时间
    if (material.submittedAt) {
      times.push({ label: '提交时间', date: material.submittedAt });
    }
    if (material.file?.submittedAt) {
      times.push({ label: '文件提交时间', date: material.file.submittedAt });
    }
    if (material.file?.modifiedAt) {
      times.push({ label: '修改时间', date: material.file.modifiedAt });
    }

    // 检测未来日期
    for (const time of times) {
      if (time.date && time.date > reviewDate) {
        inconsistencies.push({
          materialName: material.name,
          type: 'future_date',
          description: `"${material.name}" 的 ${time.label} (${time.date.toISOString()}) 晚于评审日期 (${reviewDate.toISOString()})`,
          relatedTimes: times
        });
      }
    }

    // 检测时间倒置（提交时间晚于修改时间）
    if (material.file?.submittedAt && material.file?.modifiedAt) {
      if (material.file.submittedAt < material.file.modifiedAt) {
        inconsistencies.push({
          materialName: material.name,
          type: 'time_inversion',
          description: `"${material.name}" 的提交时间早于修改时间，存在逻辑矛盾`,
          relatedTimes: times
        });
      }
    }

    // 检测缺失日期
    if (material.submissionStatus === 'submitted' && !material.submittedAt) {
      inconsistencies.push({
        materialName: material.name,
        type: 'missing_date',
        description: `"${material.name}" 状态为已提交但缺少提交时间`,
        relatedTimes: times
      });
    }

    if (inconsistencies.length > 0) {
      result.issues++;
      result.timeInconsistencies.push(...inconsistencies);
    } else {
      result.passed++;
    }
  }

  return result;
}

/**
 * 检测内容自洽性
 * @param materials 材料列表
 * @returns 内容检查结果
 */
export function checkContentConsistency(
  materials: Material[]
): ContentCheckResult {
  const result: ContentCheckResult = {
    total: materials.length,
    passed: 0,
    issues: 0,
    contentInconsistencies: []
  };

  // 按名称分组材料，检测重名矛盾
  const nameGroups = new Map<string, Material[]>();
  for (const material of materials) {
    const existing = nameGroups.get(material.name) || [];
    existing.push(material);
    nameGroups.set(material.name, existing);
  }

  // 检测重名但状态矛盾的材料
  for (const [name, mats] of nameGroups) {
    if (mats.length > 1) {
      // 检查状态是否一致
      const statuses = new Set(mats.map(m => m.submissionStatus));
      if (statuses.size > 1) {
        result.issues++;
        result.contentInconsistencies.push({
          materialAName: name,
          materialBName: name,
          type: 'data_mismatch',
          description: `材料 "${name}" 存在 ${mats.length} 个实例，但状态不一致: ${[...statuses].join(', ')}`,
          conflictingData: {
            field: 'submissionStatus',
            valueA: mats[0].submissionStatus,
            valueB: mats[1].submissionStatus
          }
        });
      }

      // 检查严重程度是否矛盾
      const severities = mats
        .filter(m => m.defectSeverity)
        .map(m => m.defectSeverity);
      if (severities.length > 1) {
        const uniqueSeverities = [...new Set(severities)];
        if (uniqueSeverities.length > 1) {
          result.issues++;
          result.contentInconsistencies.push({
            materialAName: name,
            materialBName: name,
            type: 'value_conflict',
            description: `材料 "${name}" 存在多个实例但缺陷严重程度不一致: ${uniqueSeverities.join(', ')}`,
            conflictingData: {
              field: 'defectSeverity',
              valueA: severities[0],
              valueB: severities[1]
            }
          });
        }
      }
    }

    // 检查单个材料内部的矛盾
    for (const material of mats) {
      const materialIssues: ContentInconsistency[] = [];

      // 已提交但无文件路径
      if (
        material.submissionStatus === 'submitted' &&
        !material.filepath
      ) {
        materialIssues.push({
          materialAName: material.name,
          materialBName: '',
          type: 'missing_field',
          description: `材料 "${material.name}" 状态为已提交但缺少文件路径`,
          conflictingData: {
            field: 'filepath',
            valueA: undefined,
            valueB: 'required'
          }
        });
      }

      // 有缺陷描述但无严重程度
      if (material.defectDescription && !material.defectSeverity) {
        materialIssues.push({
          materialAName: material.name,
          materialBName: '',
          type: 'missing_field',
          description: `材料 "${material.name}" 有缺陷描述但未指定严重程度`,
          conflictingData: {
            field: 'defectSeverity',
            valueA: undefined,
            valueB: 'required'
          }
        });
      }

      if (materialIssues.length > 0) {
        result.issues++;
        result.contentInconsistencies.push(...materialIssues);
      } else {
        result.passed++;
      }
    }
  }

  // 修正 passed 计数（考虑已处理的单材料问题）
  result.passed = result.total - result.issues;
  if (result.passed < 0) result.passed = 0;

  return result;
}

/**
 * 汇总所有缺陷检测结果
 * @param materials 材料列表
 * @param clauses 条款列表（可选，用于关联检查项）
 * @param options 检测选项
 * @returns 完整性检测结果
 */
export function detectDefects(
  materials: Material[],
  clauses?: Clause[],
  options: IntegrityCheckOptions = {}
): IntegrityCheckResult {
  const {
    reviewDate = new Date(),
    checkFileExists: doCheckFileExists = true,
    checkTimeConsistency: doCheckTimeConsistency = true,
    checkContentConsistency: doCheckContentConsistency = true,
    baseDir
  } = options;

  const defects: Defect[] = [];
  const details = {
    fileCheck: { total: 0, exists: 0, missing: 0, missingMaterials: [] } as FileCheckResult,
    timeCheck: { total: 0, passed: 0, issues: 0, timeInconsistencies: [] } as TimeCheckResult,
    contentCheck: { total: 0, passed: 0, issues: 0, contentInconsistencies: [] } as ContentCheckResult
  };

  // 文件存在性检测
  if (doCheckFileExists) {
    details.fileCheck = checkFileExists(materials, baseDir);

    // 将缺失材料转换为缺陷
    for (const material of details.fileCheck.missingMaterials) {
      defects.push({
        id: `defect-file-${material.name}-${Date.now()}`,
        checkItemId: material.relatedCheckItemIds[0] || '',
        clauseId: material.relatedCheckItemIds[0] || '',
        description: `材料 "${material.name}" 缺失或文件路径不存在: ${material.filepath || '未指定路径'}`,
        type: 'missing',
        severity: DefectSeverity.CRITICAL,
        detectedAt: new Date(),
        remediationSuggestion: `请补充材料 "${material.name}" 或检查文件路径是否正确`
      });
    }
  }

  // 时间逻辑检测
  if (doCheckTimeConsistency) {
    details.timeCheck = checkTimeConsistency(materials, reviewDate);

    // 将时间矛盾转换为缺陷
    for (const inconsistency of details.timeCheck.timeInconsistencies) {
      let severity = DefectSeverity.MINOR;
      if (inconsistency.type === 'future_date') {
        severity = DefectSeverity.MAJOR;
      }

      defects.push({
        id: `defect-time-${inconsistency.materialName}-${Date.now()}`,
        checkItemId: '',
        clauseId: '',
        description: inconsistency.description,
        type: 'time_inconsistency',
        severity,
        detectedAt: new Date(),
        remediationSuggestion: `请检查并修正 "${inconsistency.materialName}" 的时间信息`
      });
    }
  }

  // 内容自洽性检测
  if (doCheckContentConsistency) {
    details.contentCheck = checkContentConsistency(materials);

    // 将内容矛盾转换为缺陷
    for (const inconsistency of details.contentCheck.contentInconsistencies) {
      defects.push({
        id: `defect-content-${inconsistency.materialAName}-${Date.now()}`,
        checkItemId: '',
        clauseId: '',
        description: inconsistency.description,
        type: 'content_inconsistency',
        severity: DefectSeverity.MAJOR,
        detectedAt: new Date(),
        remediationSuggestion: `请核实 "${inconsistency.materialAName}" 的内容一致性`
      });
    }
  }

  // 关联缺陷到条款（如果提供了条款库）
  if (clauses && clauses.length > 0) {
    for (const defect of defects) {
      if (!defect.clauseId) {
        // 尝试通过检查项ID找到对应条款
        for (const clause of clauses) {
          for (const subClause of clause.subClauses) {
            if (
              defect.checkItemId &&
              subClause.id === defect.checkItemId
            ) {
              defect.clauseId = clause.id;
              break;
            }
          }
        }
      }
    }
  }

  const passed = defects.length === 0;

  return {
    passed,
    defects,
    details
  };
}

/**
 * 生成缺陷报告
 * @param checkResult 完整性检测结果
 * @param materials 材料列表（可选，用于补充信息）
 * @returns 缺陷报告
 */
export function generateDefectReport(
  checkResult: IntegrityCheckResult,
  materials?: Material[]
): DefectReport {
  const { defects, details } = checkResult;

  // 统计缺陷数量
  const criticalCount = defects.filter(d => d.severity === DefectSeverity.CRITICAL).length;
  const majorCount = defects.filter(d => d.severity === DefectSeverity.MAJOR).length;
  const minorCount = defects.filter(d => d.severity === DefectSeverity.MINOR).length;
  const warningCount = defects.filter(d => d.severity === DefectSeverity.WARNING).length;

  // 计算整体缺陷度
  const totalMaterials = materials?.length || details.fileCheck.total || 1;
  const defectDegree = Math.min(1, defects.length / totalMaterials);

  // 按严重程度排序
  const sortedDefects = [...defects].sort((a, b) => {
    const severityOrder = {
      [DefectSeverity.CRITICAL]: 0,
      [DefectSeverity.MAJOR]: 1,
      [DefectSeverity.MINOR]: 2,
      [DefectSeverity.WARNING]: 3
    };
    return severityOrder[a.severity] - severityOrder[b.severity];
  });

  return {
    defects: sortedDefects,
    totalCount: defects.length,
    criticalCount,
    majorCount,
    minorCount,
    defectDegree,
    generatedAt: new Date()
  };
}

/**
 * 导出完整性检测结果为 JSON
 * @param checkResult 完整性检测结果
 * @returns JSON 字符串
 */
export function exportCheckResultToJson(checkResult: IntegrityCheckResult): string {
  return JSON.stringify(checkResult, null, 2);
}

/**
 * 导出缺陷报告为 JSON
 * @param report 缺陷报告
 * @returns JSON 字符串
 */
export function exportDefectReportToJson(report: DefectReport): string {
  return JSON.stringify(report, null, 2);
}
