/**
 * 材料目录加载器
 * 实现科室材料的加载和解析，支持 CSV/JSON 多种格式
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  Material,
  SubmissionStatus,
  MaterialFile,
  DefectSeverity
} from '../types';
import { parseCsv } from './CsvParser';

/**
 * 文件格式类型
 */
export type FileFormat = 'json' | 'csv' | 'yaml' | 'unknown';

/**
 * 加载材料选项
 */
export interface LoadMaterialsOptions {
  /** 材料目录路径 */
  materialsPath: string;
  /** 是否递归扫描子目录 */
  recursive?: boolean;
  /** 文件扩展名过滤 */
  extensions?: string[];
}

/**
 * 从 JSON 文件加载材料目录
 * @param filePath JSON 文件路径
 * @returns 材料数组
 */
export function loadMaterialsFromJson(filePath: string): Material[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`材料文件不存在: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);

  // 支持数组格式
  if (Array.isArray(data)) {
    return data.map(item => normalizeMaterial(item));
  }

  // 支持 { materials: [...] } 格式
  if (data.materials && Array.isArray(data.materials)) {
    return data.materials.map((item: any) => normalizeMaterial(item));
  }

  // 支持 { items: [...] } 格式
  if (data.items && Array.isArray(data.items)) {
    return data.items.map((item: any) => normalizeMaterial(item));
  }

  throw new Error(`无法解析 JSON 文件格式: ${filePath}`);
}

/**
 * 从 CSV 文件加载材料目录
 * @param filePath CSV 文件路径
 * @returns 材料数组
 */
export function loadMaterialsFromCsv(filePath: string): Material[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`材料文件不存在: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  return parseCsv(content);
}

/**
 * 规范化材料对象，确保必填字段存在
 * @param item 原始材料对象
 * @returns 规范化后的材料对象
 */
function normalizeMaterial(item: any): Material {
  // 解析提交状态
  let submissionStatus = SubmissionStatus.NOT_SUBMITTED;
  if (item.submissionStatus) {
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
    submissionStatus = statusMap[String(item.submissionStatus).toLowerCase()] || SubmissionStatus.NOT_SUBMITTED;
  }

  // 解析缺陷严重程度
  let defectSeverity: DefectSeverity | undefined;
  if (item.defectSeverity) {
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
    defectSeverity = severityMap[String(item.defectSeverity).toLowerCase()];
  }

  // 解析关联检查项 ID 列表
  let relatedCheckItemIds: string[] = [];
  if (item.relatedCheckItemIds) {
    if (Array.isArray(item.relatedCheckItemIds)) {
      relatedCheckItemIds = item.relatedCheckItemIds.map((id: any) => String(id));
    } else if (typeof item.relatedCheckItemIds === 'string') {
      relatedCheckItemIds = item.relatedCheckItemIds.split(';').map((id: string) => id.trim()).filter((id: string) => id);
    }
  }

  // 解析提交时间
  let submittedAt: Date | undefined;
  if (item.submittedAt) {
    const parsed = new Date(item.submittedAt);
    if (!isNaN(parsed.getTime())) {
      submittedAt = parsed;
    }
  }

  // 构建文件信息
  let file: MaterialFile | undefined;
  if (item.filepath || item.filename) {
    file = {
      filename: item.filename || item.filepath || '',
      filepath: item.filepath || '',
      size: item.size ? parseInt(String(item.size), 10) : undefined,
      submittedAt,
      modifiedAt: item.modifiedAt ? new Date(item.modifiedAt) : undefined
    };
  }

  return {
    name: String(item.name || ''),
    description: item.description ? String(item.description) : undefined,
    filepath: item.filepath ? String(item.filepath) : undefined,
    relatedCheckItemIds,
    submissionStatus,
    defectDescription: item.defectDescription ? String(item.defectDescription) : undefined,
    defectSeverity,
    submittedAt,
    file
  };
}

/**
 * 检测文件格式
 * @param filePath 文件路径
 * @returns 文件格式
 */
export function detectFormat(filePath: string): FileFormat {
  const ext = path.extname(filePath).toLowerCase();

  switch (ext) {
    case '.json':
      return 'json';
    case '.csv':
      return 'csv';
    case '.yaml':
    case '.yml':
      return 'yaml';
    default:
      return 'unknown';
  }
}

/**
 * 加载材料 - 统一入口
 * 根据文件扩展名自动调用对应的加载器
 * @param filePath 材料文件路径
 * @returns 材料数组
 */
export function loadMaterials(filePath: string): Material[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`材料文件不存在: ${filePath}`);
  }

  const format = detectFormat(filePath);

  switch (format) {
    case 'json':
      return loadMaterialsFromJson(filePath);
    case 'csv':
      return loadMaterialsFromCsv(filePath);
    case 'yaml':
      // YAML 支持暂时返回错误，提示需要额外依赖
      throw new Error('YAML 格式需要安装 yaml 依赖库，请使用 JSON 或 CSV 格式');
    default:
      throw new Error(`不支持的文件格式: ${path.extname(filePath)}，支持的格式: .json, .csv`);
  }
}

/**
 * 加载目录下的所有材料文件
 * @param dirPath 目录路径
 * @param options 加载选项
 * @returns 所有材料数组
 */
export function loadMaterialsFromDirectory(
  dirPath: string,
  options: LoadMaterialsOptions
): Material[] {
  if (!fs.existsSync(dirPath)) {
    throw new Error(`材料目录不存在: ${dirPath}`);
  }

  const stats = fs.statSync(dirPath);
  const {
    recursive = false,
    extensions = ['.json', '.csv']
  } = options;

  // 如果是文件，直接加载
  if (stats.isFile()) {
    return loadMaterials(dirPath);
  }

  // 如果是目录，递归扫描
  const materials: Material[] = [];
  const files = fs.readdirSync(dirPath);

  for (const file of files) {
    const filePath = path.join(dirPath, file);
    const fileStats = fs.statSync(filePath);

    if (fileStats.isDirectory() && recursive) {
      // 递归处理子目录
      const subMaterials = loadMaterialsFromDirectory(filePath, options);
      materials.push(...subMaterials);
    } else if (fileStats.isFile()) {
      // 检查扩展名
      const ext = path.extname(file).toLowerCase();
      if (extensions.includes(ext)) {
        try {
          const fileMaterials = loadMaterials(filePath);
          materials.push(...fileMaterials);
        } catch (error) {
          console.warn(`加载文件失败 ${filePath}:`, (error as Error).message);
        }
      }
    }
  }

  return materials;
}

/**
 * 验证材料数据的完整性
 * @param materials 材料数组
 * @returns 验证结果
 */
export function validateMaterials(materials: Material[]): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (let i = 0; i < materials.length; i++) {
    const material = materials[i];

    // 检查必填字段
    if (!material.name) {
      errors.push(`材料 #${i + 1}: 缺少材料名称`);
    }

    // 检查关联检查项
    if (material.relatedCheckItemIds.length === 0) {
      warnings.push(`材料 "${material.name}": 没有关联的检查项 ID`);
    }

    // 检查文件路径存在性（仅警告）
    if (material.filepath && !fs.existsSync(material.filepath)) {
      warnings.push(`材料 "${material.name}": 文件路径不存在 - ${material.filepath}`);
    }

    // 检查提交时间合理性
    if (material.submittedAt) {
      const now = new Date();
      if (material.submittedAt > now) {
        warnings.push(`材料 "${material.name}": 提交时间晚于当前时间`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
