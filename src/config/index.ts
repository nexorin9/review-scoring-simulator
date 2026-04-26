/**
 * 配置管理模块
 * 提供配置文件的加载、保存和默认路径管理
 */

import * as fs from 'fs';
import * as path from 'path';
import { log, info, warn, error } from '../utils';

/**
 * 应用配置接口
 */
export interface AppConfig {
  /** 条款库路径 */
  clauseLibraryPath: string;
  /** 材料目录路径 */
  materialsPath: string;
  /** 输出目录路径 */
  outputPath: string;
  /** 日志目录路径 */
  logPath: string;
  /** 历史数据路径 */
  historyPath: string;
  /** 报告格式 (html, csv, json) */
  defaultReportFormat: 'html' | 'csv' | 'json';
  /** 是否启用调试模式 */
  debugMode: boolean;
  /** 最大整改清单数量 */
  maxRemediationItems: number;
  /** 评审类型 */
  reviewType: string;
  /** 评审级别 */
  reviewLevel?: string;
}

/**
 * 默认配置
 */
export const DEFAULT_CONFIG: AppConfig = {
  clauseLibraryPath: './data/clause-library.json',
  materialsPath: './data/materials',
  outputPath: './data/output',
  logPath: './logs',
  historyPath: './data/history',
  defaultReportFormat: 'html',
  debugMode: false,
  maxRemediationItems: 100,
  reviewType: '等级评审',
  reviewLevel: '三级甲等'
};

/**
 * 配置文件名称
 */
const CONFIG_FILE_NAME = 'config.json';

/**
 * 配置文件目录
 */
const CONFIG_DIR = path.resolve(process.cwd(), 'config');

/**
 * 配置文件路径
 */
function getConfigFilePath(): string {
  return path.join(CONFIG_DIR, CONFIG_FILE_NAME);
}

/**
 * 确保配置目录存在
 */
function ensureConfigDir(): void {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

/**
 * 加载配置文件
 * 如果配置文件不存在，返回默认配置
 */
export function loadConfig(): AppConfig {
  const configPath = getConfigFilePath();

  try {
    if (fs.existsSync(configPath)) {
      const content = fs.readFileSync(configPath, 'utf8');
      const loadedConfig = JSON.parse(content) as Partial<AppConfig>;
      info(`配置文件加载成功: ${configPath}`);
      return { ...DEFAULT_CONFIG, ...loadedConfig };
    } else {
      info('配置文件不存在，使用默认配置');
      return { ...DEFAULT_CONFIG };
    }
  } catch (err) {
    warn(`配置文件加载失败: ${err instanceof Error ? err.message : '未知错误'}，使用默认配置`);
    return { ...DEFAULT_CONFIG };
  }
}

/**
 * 保存配置文件
 */
export function saveConfig(config: AppConfig): boolean {
  const configPath = getConfigFilePath();

  try {
    ensureConfigDir();
    const content = JSON.stringify(config, null, 2);
    fs.writeFileSync(configPath, content, 'utf8');
    info(`配置文件保存成功: ${configPath}`);
    return true;
  } catch (err) {
    error(`配置文件保存失败: ${err instanceof Error ? err.message : '未知错误'}`);
    return false;
  }
}

/**
 * 获取默认条款库路径
 */
export function getDefaultClauseLibraryPath(): string {
  const config = loadConfig();
  return path.resolve(process.cwd(), config.clauseLibraryPath);
}

/**
 * 获取默认输出路径
 */
export function getDefaultOutputPath(): string {
  const config = loadConfig();
  return path.resolve(process.cwd(), config.outputPath);
}

/**
 * 获取默认材料目录路径
 */
export function getDefaultMaterialsPath(): string {
  const config = loadConfig();
  return path.resolve(process.cwd(), config.materialsPath);
}

/**
 * 获取默认日志路径
 */
export function getDefaultLogPath(): string {
  const config = loadConfig();
  return path.resolve(process.cwd(), config.logPath);
}

/**
 * 获取默认历史数据路径
 */
export function getDefaultHistoryPath(): string {
  const config = loadConfig();
  return path.resolve(process.cwd(), config.historyPath);
}

/**
 * 获取评审类型
 */
export function getReviewType(): string {
  const config = loadConfig();
  return config.reviewType;
}

/**
 * 获取评审级别
 */
export function getReviewLevel(): string | undefined {
  const config = loadConfig();
  return config.reviewLevel;
}

/**
 * 检查配置是否完整
 */
export function validateConfig(config: AppConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!config.clauseLibraryPath) {
    errors.push('条款库路径不能为空');
  }

  if (!config.outputPath) {
    errors.push('输出路径不能为空');
  }

  if (!['html', 'csv', 'json'].includes(config.defaultReportFormat)) {
    errors.push('报告格式必须是 html、csv 或 json');
  }

  if (config.maxRemediationItems <= 0) {
    errors.push('最大整改清单数量必须大于 0');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * 重置配置为默认配置
 */
export function resetConfig(): boolean {
  return saveConfig(DEFAULT_CONFIG);
}

/**
 * 导出当前配置（用于调试）
 */
export function exportConfig(): AppConfig {
  return loadConfig();
}

export default {
  loadConfig,
  saveConfig,
  getDefaultClauseLibraryPath,
  getDefaultOutputPath,
  getDefaultMaterialsPath,
  getDefaultLogPath,
  getDefaultHistoryPath,
  getReviewType,
  getReviewLevel,
  validateConfig,
  resetConfig,
  exportConfig,
  DEFAULT_CONFIG
};