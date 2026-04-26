/**
 * 材料时间序矛盾检测规则
 * 检测材料中的时间序矛盾（提交时间、修改时间、上传时间等）
 */

import {
  Material,
  Defect,
  DefectSeverity
} from '../types';

/**
 * 时间序缺陷
 */
export interface TimeSequenceDefect {
  /** 缺陷ID */
  id: string;
  /** 材料名称 */
  materialName: string;
  /** 缺陷类型 */
  type: 'time_inversion' | 'future_date' | 'time_gap' | 'missing_date' | 'illogical_sequence';
  /** 描述 */
  description: string;
  /** 严重程度 */
  severity: DefectSeverity;
  /** 相关时间信息 */
  relatedTimes: TimeInfo[];
  /** 整改建议 */
  suggestion: string;
}

/**
 * 时间信息
 */
export interface TimeInfo {
  /** 时间标签 */
  label: string;
  /** 时间值 */
  value: Date | undefined;
  /** 原始字符串 */
  rawString?: string;
}

/**
 * 时间序列分析结果
 */
export interface TimeSequenceAnalysis {
  /** 通过检测的材料数 */
  passed: number;
  /** 存在问题的材料数 */
  issues: number;
  /** 缺陷列表 */
  defects: TimeSequenceDefect[];
  /** 详细分析 */
  details: {
    materialName: string;
    times: TimeInfo[];
    problems: string[];
  }[];
}

/**
 * 检测选项
 */
export interface TimeSequenceCheckOptions {
  /** 评审日期（用于判断未来日期） */
  reviewDate?: Date;
  /** 允许的最大时间间隙（天） */
  maxTimeGapDays?: number;
  /** 是否严格模式（更多检测） */
  strictMode?: boolean;
}

/**
 * 从材料内容中提取时间信息
 * 支持多种日期格式
 * @param content 材料内容字符串
 * @returns 提取的时间信息数组
 */
export function parseTimeFromContent(content: string): { label: string; date: Date | undefined; raw: string }[] {
  const times: { label: string; date: Date | undefined; raw: string }[] = [];

  if (!content || typeof content !== 'string') {
    return times;
  }

  // 常见日期时间格式正则
  const datePatterns = [
    // YYYY-MM-DD HH:mm:ss 或 YYYY-MM-DD
    { pattern: /(\d{4}[-/年]\d{1,2}[-/月]\d{1,2}[日]?(?:\s+\d{1,2}[时:]\d{1,2}[分:]\d{1,2}[秒]?)?)/g, type: 'datetime' },
    // DD/MM/YYYY 或 DD-MM-YYYY
    { pattern: /(\d{1,2}[-/]\d{1,2}[-/]\d{4})/g, type: 'date' },
    // YYYY年MM月DD日
    { pattern: /(\d{4}年\d{1,2}月\d{1,2}日(?:\s+\d{1,2}时\d{1,2}分)?)/g, type: 'datetime' },
    // 完整中文日期
    { pattern: /((?:19|20)\d{2}年(?:0[1-9]|1[0-2])月(?:0[1-9]|[12]\d|3[01])日)/g, type: 'date' },
  ];

  for (const { pattern, type } of datePatterns) {
    const matches = content.match(pattern);
    if (matches) {
      for (const match of matches) {
        const normalized = match
          .replace(/年/g, '-')
          .replace(/月/g, '-')
          .replace(/日/g, '')
          .replace(/时/g, ':')
          .replace(/分/g, ':')
          .replace(/秒/g, '')
          .replace(/\s+/g, ' ')
          .trim();

        let date: Date | undefined;
        try {
          // 尝试解析不同格式
          if (type === 'datetime' && normalized.includes(':')) {
            date = new Date(normalized);
          } else {
            date = new Date(normalized);
          }
          // 检查是否有效
          if (isNaN(date.getTime())) {
            date = undefined;
          }
        } catch {
          date = undefined;
        }

        times.push({
          label: `内容时间${times.length + 1}`,
          date,
          raw: match
        });
      }
    }
  }

  return times;
}

/**
 * 检测时间倒置
 * 提交时间早于修改时间等逻辑矛盾
 * @param material 材料对象
 * @returns 时间倒置缺陷（无问题则返回null）
 */
export function detectTimeInversion(material: Material): TimeSequenceDefect | null {
  const times: TimeInfo[] = [];

  // 收集相关时间
  if (material.submittedAt) {
    times.push({ label: '提交时间', value: material.submittedAt });
  }
  if (material.file?.submittedAt) {
    times.push({ label: '文件提交时间', value: material.file.submittedAt });
  }
  if (material.file?.modifiedAt) {
    times.push({ label: '文件修改时间', value: material.file.modifiedAt });
  }

  // 按时间线排序检测
  for (let i = 0; i < times.length; i++) {
    for (let j = i + 1; j < times.length; j++) {
      const timeA = times[i];
      const timeB = times[j];

      // 如果后面的时间比前面早（应该是先创建后修改）
      if (timeA.value && timeB.value && timeA.value > timeB.value) {
        // 特定场景：文件修改时间早于提交时间（正常：先修改后提交）
        if (timeA.label === '文件修改时间' && timeB.label === '提交时间') {
          return {
            id: `time-inv-${material.name}-${Date.now()}`,
            materialName: material.name,
            type: 'time_inversion',
            description: `材料 "${material.name}" 的文件修改时间晚于提交时间，存在逻辑矛盾（文件应在提交前完成修改）`,
            severity: DefectSeverity.MAJOR,
            relatedTimes: times,
            suggestion: `请检查 "${material.name}" 的文件修改时间和提交时间，确保时间逻辑正确`
          };
        }
      }
    }
  }

  return null;
}

/**
 * 检测未来日期
 * 材料中的日期晚于评审日期
 * @param material 材料对象
 * @param reviewDate 评审日期
 * @returns 未来日期缺陷列表
 */
export function detectFutureDate(
  material: Material,
  reviewDate: Date = new Date()
): TimeSequenceDefect[] {
  const defects: TimeSequenceDefect[] = [];
  const times: TimeInfo[] = [];

  // 收集相关时间
  if (material.submittedAt) {
    times.push({ label: '提交时间', value: material.submittedAt });
  }
  if (material.file?.submittedAt) {
    times.push({ label: '文件提交时间', value: material.file.submittedAt });
  }
  if (material.file?.modifiedAt) {
    times.push({ label: '文件修改时间', value: material.file.modifiedAt });
  }

  // 检查未来日期
  for (const time of times) {
    if (time.value && time.value > reviewDate) {
      defects.push({
        id: `future-date-${material.name}-${time.label}-${Date.now()}`,
        materialName: material.name,
        type: 'future_date',
        description: `材料 "${material.name}" 的 ${time.label} (${time.value.toISOString().split('T')[0]}) 晚于评审日期 (${reviewDate.toISOString().split('T')[0]})，属于未来日期`,
        severity: DefectSeverity.CRITICAL,
        relatedTimes: times,
        suggestion: `请修正 "${material.name}" 的 ${time.label}，确保不晚于评审日期`
      });
    }
  }

  return defects;
}

/**
 * 检测时间间隙异常
 * 相关时间之间存在不合理的时间间隙
 * @param material 材料对象
 * @param maxGapDays 最大允许间隙（天）
 * @returns 时间间隙缺陷列表
 */
export function detectTimeGap(
  material: Material,
  maxGapDays: number = 30
): TimeSequenceDefect[] {
  const defects: TimeSequenceDefect[] = [];
  const times: TimeInfo[] = [];

  // 收集相关时间
  if (material.file?.modifiedAt) {
    times.push({ label: '文件修改时间', value: material.file.modifiedAt });
  }
  if (material.file?.submittedAt) {
    times.push({ label: '文件提交时间', value: material.file.submittedAt });
  }
  if (material.submittedAt) {
    times.push({ label: '材料提交时间', value: material.submittedAt });
  }

  // 检查相邻时间间隙
  for (let i = 0; i < times.length - 1; i++) {
    const timeA = times[i];
    const timeB = times[i + 1];

    if (timeA.value && timeB.value) {
      const gapMs = timeB.value.getTime() - timeA.value.getTime();
      const gapDays = gapMs / (1000 * 60 * 60 * 24);

      // 负值表示倒置（由 detectTimeInversion 处理）
      if (gapDays < 0) continue;

      // 超过阈值
      if (gapDays > maxGapDays) {
        defects.push({
          id: `time-gap-${material.name}-${Date.now()}`,
          materialName: material.name,
          type: 'time_gap',
          description: `材料 "${material.name}" 的 ${timeA.label} 与 ${timeB.label} 之间存在 ${Math.round(gapDays)} 天的间隙，超过允许的 ${maxGapDays} 天`,
          severity: DefectSeverity.MINOR,
          relatedTimes: times,
          suggestion: `请核实 "${material.name}" 的时间记录，如间隔确实较长请提供说明`
        });
      }
    }
  }

  return defects;
}

/**
 * 检测缺失日期
 * 已提交材料但缺少时间记录
 * @param material 材料对象
 * @returns 缺失日期缺陷列表
 */
export function detectMissingDate(material: Material): TimeSequenceDefect[] {
  const defects: TimeSequenceDefect[] = [];

  // 已提交但无提交时间
  if (material.submissionStatus === 'submitted') {
    if (!material.submittedAt) {
      defects.push({
        id: `missing-date-${material.name}-${Date.now()}`,
        materialName: material.name,
        type: 'missing_date',
        description: `材料 "${material.name}" 状态为已提交但缺少提交时间`,
        severity: DefectSeverity.WARNING,
        relatedTimes: [
          { label: '提交时间', value: undefined },
          { label: '材料名称', value: undefined }
        ],
        suggestion: `请为 "${material.name}" 补充提交时间记录`
      });
    }

    // 有文件但无修改时间
    if (material.file && !material.file.modifiedAt) {
      defects.push({
        id: `missing-date-file-${material.name}-${Date.now()}`,
        materialName: material.name,
        type: 'missing_date',
        description: `材料 "${material.name}" 存在文件但缺少修改时间`,
        severity: DefectSeverity.MINOR,
        relatedTimes: [
          { label: '文件修改时间', value: undefined }
        ],
        suggestion: `请为 "${material.name}" 的文件补充修改时间`
      });
    }
  }

  return defects;
}

/**
 * 检测不合逻辑的时间序列
 * 如：提交审核时间晚于审核完成时间
 * @param material 材料对象
 * @returns 不合逻辑序列缺陷
 */
export function detectIllogicalSequence(material: Material): TimeSequenceDefect[] {
  const defects: TimeSequenceDefect[] = [];

  // 如果状态为已提交，但提交时间过早（早于合理范围）
  if (material.submissionStatus === 'submitted' && material.submittedAt) {
    const submittedTime = material.submittedAt.getTime();
    const now = Date.now();
    const oneYearAgo = now - 365 * 24 * 60 * 60 * 1000;

    // 提交时间早于一年前（可能是录入错误）
    if (submittedTime < oneYearAgo) {
      defects.push({
        id: `illogical-seq-${material.name}-${Date.now()}`,
        materialName: material.name,
        type: 'illogical_sequence',
        description: `材料 "${material.name}" 的提交时间早于一年前，可能存在录入错误`,
        severity: DefectSeverity.MINOR,
        relatedTimes: [
          { label: '提交时间', value: material.submittedAt }
        ],
        suggestion: `请核实 "${material.name}" 的提交时间是否正确`
      });
    }
  }

  return defects;
}

/**
 * 生成时间序缺陷清单
 * @param materials 材料列表
 * @param reviewDate 评审日期
 * @param options 检测选项
 * @returns 时间序列分析结果
 */
export function generateTimeDefects(
  materials: Material[],
  reviewDate: Date = new Date(),
  options: TimeSequenceCheckOptions = {}
): TimeSequenceAnalysis {
  const {
    maxTimeGapDays = 30,
    strictMode = false
  } = options;

  const allDefects: TimeSequenceDefect[] = [];
  const details: TimeSequenceAnalysis['details'] = [];

  for (const material of materials) {
    const materialProblems: string[] = [];

    // 1. 检测时间倒置
    const inversionDefect = detectTimeInversion(material);
    if (inversionDefect) {
      allDefects.push(inversionDefect);
      materialProblems.push(inversionDefect.description);
    }

    // 2. 检测未来日期
    const futureDateDefects = detectFutureDate(material, reviewDate);
    for (const defect of futureDateDefects) {
      allDefects.push(defect);
      materialProblems.push(defect.description);
    }

    // 3. 检测时间间隙
    const timeGapDefects = detectTimeGap(material, maxTimeGapDays);
    for (const defect of timeGapDefects) {
      allDefects.push(defect);
      materialProblems.push(defect.description);
    }

    // 4. 检测缺失日期
    const missingDateDefects = detectMissingDate(material);
    for (const defect of missingDateDefects) {
      allDefects.push(defect);
      materialProblems.push(defect.description);
    }

    // 5. 严格模式下检测不合逻辑序列
    if (strictMode) {
      const illogicalDefects = detectIllogicalSequence(material);
      for (const defect of illogicalDefects) {
        allDefects.push(defect);
        materialProblems.push(defect.description);
      }
    }

    // 记录详情
    const times: TimeInfo[] = [];
    if (material.submittedAt) {
      times.push({ label: '提交时间', value: material.submittedAt });
    }
    if (material.file?.modifiedAt) {
      times.push({ label: '文件修改时间', value: material.file.modifiedAt });
    }
    if (material.file?.submittedAt) {
      times.push({ label: '文件提交时间', value: material.file.submittedAt });
    }

    details.push({
      materialName: material.name,
      times,
      problems: materialProblems
    });
  }

  // 按严重程度排序
  const sortedDefects = allDefects.sort((a, b) => {
    const severityOrder = {
      [DefectSeverity.CRITICAL]: 0,
      [DefectSeverity.MAJOR]: 1,
      [DefectSeverity.MINOR]: 2,
      [DefectSeverity.WARNING]: 3
    };
    return severityOrder[a.severity] - severityOrder[b.severity];
  });

  return {
    passed: materials.length - new Set(allDefects.map(d => d.materialName)).size,
    issues: new Set(allDefects.map(d => d.materialName)).size,
    defects: sortedDefects,
    details
  };
}

/**
 * 将时间序列缺陷转换为通用缺陷格式
 * @param timeDefects 时间序列缺陷列表
 * @returns 通用缺陷列表
 */
export function convertToDefects(timeDefects: TimeSequenceDefect[]): Defect[] {
  return timeDefects.map(td => ({
    id: td.id,
    checkItemId: '',
    clauseId: '',
    description: td.description,
    type: 'time_inconsistency' as const,
    severity: td.severity,
    detectedAt: new Date(),
    remediationSuggestion: td.suggestion
  }));
}

/**
 * 导出时间序列分析结果为 JSON
 * @param analysis 分析结果
 * @returns JSON 字符串
 */
export function exportTimeSequenceAnalysisToJson(analysis: TimeSequenceAnalysis): string {
  return JSON.stringify(analysis, null, 2);
}