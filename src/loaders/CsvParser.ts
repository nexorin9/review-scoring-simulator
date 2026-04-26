/**
 * CSV 解析器
 * 处理 CSV 格式材料的解析
 */

import { Material, SubmissionStatus, MaterialFile, DefectSeverity } from '../types';

/**
 * CSV 行数据接口
 */
interface CsvRow {
  name: string;
  description?: string;
  filepath?: string;
  relatedCheckItemIds?: string;
  submissionStatus?: string;
  defectDescription?: string;
  defectSeverity?: string;
  submittedAt?: string;
  filename?: string;
  size?: string;
  modifiedAt?: string;
}

/**
 * 解析 CSV 文本为材料数组
 * @param csvText CSV 文本内容
 * @returns 材料数组
 */
export function parseCsv(csvText: string): Material[] {
  const lines = csvText.trim().split('\n');
  if (lines.length < 2) {
    return [];
  }

  // 解析表头
  const headers = parseCsvLine(lines[0]);
  const materials: Material[] = [];

  // 解析数据行
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const values = parseCsvLine(line);
    const row: CsvRow = {} as CsvRow;

    headers.forEach((header, index) => {
      const key = header.trim() as keyof CsvRow;
      const value = values[index]?.trim() || '';
      (row as any)[key] = value;
    });

    // 转换行为材料对象
    const material = csvRowToMaterial(row);
    if (material) {
      materials.push(material);
    }
  }

  return materials;
}

/**
 * 解析单行 CSV（处理引号和转义）
 * @param line CSV 行
 * @returns 字段数组
 */
function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // 转义引号
        current += '"';
        i++; // 跳过下一个引号
      } else {
        // 开始或结束引号
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  // 添加最后一个字段
  fields.push(current);

  return fields;
}

/**
 * 将 CSV 行转换为 Material 对象
 * @param row CSV 行数据
 * @returns Material 对象或 null
 */
function csvRowToMaterial(row: CsvRow): Material | null {
  if (!row.name) {
    return null;
  }

  // 解析提交状态
  let submissionStatus = SubmissionStatus.NOT_SUBMITTED;
  if (row.submissionStatus) {
    const statusMap: Record<string, SubmissionStatus> = {
      'submitted': SubmissionStatus.SUBMITTED,
      '已提交': SubmissionStatus.SUBMITTED,
      'not_submitted': SubmissionStatus.NOT_SUBMITTED,
      '未提交': SubmissionStatus.NOT_SUBMITTED,
      'partial': SubmissionStatus.PARTIAL,
      '部分提交': SubmissionStatus.PARTIAL,
      'expired': SubmissionStatus.EXPIRED,
      '已过期': SubmissionStatus.EXPIRED
    };
    submissionStatus = statusMap[row.submissionStatus.toLowerCase()] || SubmissionStatus.NOT_SUBMITTED;
  }

  // 解析缺陷严重程度
  let defectSeverity: DefectSeverity | undefined;
  if (row.defectSeverity) {
    const severityMap: Record<string, DefectSeverity> = {
      'critical': DefectSeverity.CRITICAL,
      '严重': DefectSeverity.CRITICAL,
      'major': DefectSeverity.MAJOR,
      '主要': DefectSeverity.MAJOR,
      'minor': DefectSeverity.MINOR,
      '次要': DefectSeverity.MINOR,
      'warning': DefectSeverity.WARNING,
      '警告': DefectSeverity.WARNING
    };
    defectSeverity = severityMap[row.defectSeverity.toLowerCase()];
  }

  // 解析关联检查项 ID 列表
  const relatedCheckItemIds = row.relatedCheckItemIds
    ? row.relatedCheckItemIds.split(';').map(id => id.trim()).filter(id => id)
    : [];

  // 解析提交时间
  let submittedAt: Date | undefined;
  if (row.submittedAt) {
    const parsed = new Date(row.submittedAt);
    if (!isNaN(parsed.getTime())) {
      submittedAt = parsed;
    }
  }

  // 构建文件信息
  let file: MaterialFile | undefined;
  if (row.filepath || row.filename) {
    file = {
      filename: row.filename || row.filepath || '',
      filepath: row.filepath || '',
      size: row.size ? parseInt(row.size, 10) : undefined,
      submittedAt,
      modifiedAt: row.modifiedAt ? new Date(row.modifiedAt) : undefined
    };
  }

  return {
    name: row.name,
    description: row.description || undefined,
    filepath: row.filepath || undefined,
    relatedCheckItemIds,
    submissionStatus,
    defectDescription: row.defectDescription || undefined,
    defectSeverity,
    submittedAt,
    file
  };
}

/**
 * 将材料数组导出为 CSV 格式
 * @param materials 材料数组
 * @returns CSV 文本
 */
export function materialsToCsv(materials: Material[]): string {
  const headers = [
    'name',
    'description',
    'filepath',
    'relatedCheckItemIds',
    'submissionStatus',
    'defectDescription',
    'defectSeverity',
    'submittedAt'
  ];

  const lines: string[] = [headers.join(',')];

  for (const material of materials) {
    const values = [
      escapeCsvField(material.name),
      escapeCsvField(material.description || ''),
      escapeCsvField(material.filepath || ''),
      escapeCsvField(material.relatedCheckItemIds.join(';')),
      escapeCsvField(material.submissionStatus),
      escapeCsvField(material.defectDescription || ''),
      escapeCsvField(material.defectSeverity || ''),
      escapeCsvField(material.submittedAt?.toISOString() || '')
    ];
    lines.push(values.join(','));
  }

  return lines.join('\n');
}

/**
 * 转义 CSV 字段
 * @param field 字段值
 * @returns 转义后的字段值
 */
function escapeCsvField(field: string): string {
  if (field.includes(',') || field.includes('"') || field.includes('\n')) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}
