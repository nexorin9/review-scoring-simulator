/**
 * 日志系统模块
 * 提供统一的日志记录功能：控制台输出、文件保存、调试模式支持
 */

import * as fs from 'fs';
import * as path from 'path';

/**
 * 日志级别枚举
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  NONE = 4
}

/**
 * 日志条目接口
 */
export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  levelName: string;
  message: string;
  data?: any;
}

/**
 * 日志系统配置接口
 */
export interface LoggerConfig {
  /** 日志级别（默认 INFO） */
  level?: LogLevel;
  /** 是否输出到控制台（默认 true） */
  console?: boolean;
  /** 是否输出到文件（默认 true） */
  file?: boolean;
  /** 日志文件目录（默认 ./logs） */
  logDir?: string;
  /** 日志文件名前缀 */
  logPrefix?: string;
  /** 单个日志文件最大大小（字节），超出则轮转（默认 10MB） */
  maxFileSize?: number;
  /** 保留的日志文件数量（默认 5） */
  maxFiles?: number;
}

/**
 * 默认配置
 */
const DEFAULT_CONFIG: Required<LoggerConfig> = {
  level: LogLevel.INFO,
  console: true,
  file: true,
  logDir: './logs',
  logPrefix: 'app',
  maxFileSize: 10 * 1024 * 1024, // 10MB
  maxFiles: 5
};

/**
 * 日志系统类
 * 提供统一的日志记录接口，支持控制台输出和文件保存
 */
export class Logger {
  private config: Required<LoggerConfig>;
  private logs: LogEntry[] = [];
  private currentFile: string = '';
  private currentFileSize: number = 0;

  /**
   * 创建日志系统实例
   */
  constructor(config: LoggerConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.ensureLogDir();
    this.initCurrentFile();
  }

  /**
   * 确保日志目录存在
   */
  private ensureLogDir(): void {
    const logDir = path.resolve(this.config.logDir);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
  }

  /**
   * 初始化当前日志文件
   */
  private initCurrentFile(): void {
    const date = this.getDateString();
    this.currentFile = path.join(
      this.config.logDir,
      `${this.config.logPrefix}_${date}.log`
    );
    this.updateCurrentFileSize();
  }

  /**
   * 更新当前日志文件大小
   */
  private updateCurrentFileSize(): void {
    try {
      if (fs.existsSync(this.currentFile)) {
        const stats = fs.statSync(this.currentFile);
        this.currentFileSize = stats.size;
      } else {
        this.currentFileSize = 0;
      }
    } catch {
      this.currentFileSize = 0;
    }
  }

  /**
   * 获取日期字符串
   */
  private getDateString(): string {
    const now = new Date();
    return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  }

  /**
   * 获取时间戳字符串
   */
  private getTimestamp(): string {
    const now = new Date();
    return now.toISOString();
  }

  /**
   * 获取日志级别名称
   */
  private getLevelName(level: LogLevel): string {
    const names: Record<LogLevel, string> = {
      [LogLevel.DEBUG]: 'DEBUG',
      [LogLevel.INFO]: 'INFO',
      [LogLevel.WARN]: 'WARN',
      [LogLevel.ERROR]: 'ERROR',
      [LogLevel.NONE]: 'NONE'
    };
    return names[level];
  }

  /**
   * 检查是否应该记录该级别
   */
  private shouldLog(level: LogLevel): boolean {
    return level >= this.config.level;
  }

  /**
   * 滚动日志文件
   */
  private rotateLogFile(): void {
    if (this.currentFileSize >= this.config.maxFileSize) {
      // 轮转旧文件
      for (let i = this.config.maxFiles - 1; i >= 1; i--) {
        const oldFile = `${this.currentFile}.${i}`;
        const newFile = `${this.currentFile}.${i + 1}`;
        if (fs.existsSync(oldFile)) {
          if (i >= this.config.maxFiles - 1) {
            fs.unlinkSync(oldFile);
          } else {
            fs.renameSync(oldFile, newFile);
          }
        }
      }
      // 重命名当前文件为 .1
      if (fs.existsSync(this.currentFile)) {
        fs.renameSync(this.currentFile, `${this.currentFile}.1`);
      }
      this.currentFileSize = 0;
    }
  }

  /**
   * 格式化日志消息
   */
  private formatMessage(entry: LogEntry): string {
    let msg = `[${entry.timestamp}] [${entry.levelName}] ${entry.message}`;
    if (entry.data !== undefined) {
      if (typeof entry.data === 'object') {
        msg += `\n  Data: ${JSON.stringify(entry.data, null, 2)}`;
      } else {
        msg += `\n  Data: ${entry.data}`;
      }
    }
    return msg;
  }

  /**
   * 记录日志条目
   */
  private writeLog(level: LogLevel, message: string, data?: any): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const entry: LogEntry = {
      timestamp: this.getTimestamp(),
      level,
      levelName: this.getLevelName(level),
      message,
      data
    };

    this.logs.push(entry);

    // 输出到控制台
    if (this.config.console) {
      this.logToConsole(entry);
    }

    // 保存到文件
    if (this.config.file) {
      this.logToFile(entry);
    }
  }

  /**
   * 输出到控制台
   */
  private logToConsole(entry: LogEntry): void {
    const msg = this.formatMessage(entry);
    switch (entry.level) {
      case LogLevel.DEBUG:
        console.debug(msg);
        break;
      case LogLevel.INFO:
        console.info(msg);
        break;
      case LogLevel.WARN:
        console.warn(msg);
        break;
      case LogLevel.ERROR:
        console.error(msg);
        break;
    }
  }

  /**
   * 保存到文件
   */
  private logToFile(entry: LogEntry): void {
    try {
      this.rotateLogFile();
      const msg = this.formatMessage(entry) + '\n';
      fs.appendFileSync(this.currentFile, msg);
      this.currentFileSize += Buffer.byteLength(msg, 'utf8');
    } catch (error) {
      console.error('Failed to write log to file:', error);
    }
  }

  /**
   * 普通日志
   */
  public log(message: string, data?: any): void {
    this.writeLog(LogLevel.INFO, message, data);
  }

  /**
   * 信息日志
   */
  public info(message: string, data?: any): void {
    this.writeLog(LogLevel.INFO, message, data);
  }

  /**
   * 警告日志
   */
  public warn(message: string, data?: any): void {
    this.writeLog(LogLevel.WARN, message, data);
  }

  /**
   * 错误日志
   */
  public error(message: string, data?: any): void {
    this.writeLog(LogLevel.ERROR, message, data);
  }

  /**
   * 调试日志（仅在 DEBUG 模式下）
   */
  public debug(message: string, data?: any): void {
    this.writeLog(LogLevel.DEBUG, message, data);
  }

  /**
   * 获取所有日志
   */
  public getLogs(): LogEntry[] {
    return [...this.logs];
  }

  /**
   * 获取指定级别的日志
   */
  public getLogsByLevel(level: LogLevel): LogEntry[] {
    return this.logs.filter(entry => entry.level === level);
  }

  /**
   * 清空日志缓冲区
   */
  public clear(): void {
    this.logs = [];
  }

  /**
   * 保存日志到文件（强制）
   */
  public saveToFile(filePath?: string): void {
    const targetPath = filePath || this.currentFile;
    const content = this.logs
      .map(entry => this.formatMessage(entry))
      .join('\n');
    fs.writeFileSync(targetPath, content + '\n', 'utf8');
  }

  /**
   * 导出日志为 JSON 格式
   */
  public exportToJson(filePath?: string): void {
    const targetPath = filePath || path.join(this.config.logDir, `${this.config.logPrefix}_export_${Date.now()}.json`);
    fs.writeFileSync(targetPath, JSON.stringify(this.logs, null, 2), 'utf8');
  }

  /**
   * 获取日志统计
   */
  public getStats(): { total: number; byLevel: Record<string, number> } {
    const byLevel: Record<string, number> = {
      DEBUG: 0,
      INFO: 0,
      WARN: 0,
      ERROR: 0
    };

    for (const entry of this.logs) {
      byLevel[entry.levelName]++;
    }

    return {
      total: this.logs.length,
      byLevel
    };
  }

  /**
   * 设置日志级别
   */
  public setLevel(level: LogLevel): void {
    this.config.level = level;
  }

  /**
   * 启用调试模式
   */
  public enableDebug(): void {
    this.config.level = LogLevel.DEBUG;
  }

  /**
   * 禁用调试模式
   */
  public disableDebug(): void {
    if (this.config.level === LogLevel.DEBUG) {
      this.config.level = LogLevel.INFO;
    }
  }

  /**
   * 获取当前日志文件路径
   */
  public getCurrentLogFile(): string {
    return this.currentFile;
  }
}

/**
 * 全局日志实例
 */
let globalLogger: Logger | null = null;

/**
 * 获取全局日志实例
 */
export function getLogger(): Logger {
  if (!globalLogger) {
    // 检查环境变量
    const debugMode = process.env.DEBUG === 'true' || process.env.DEBUG === '1';
    globalLogger = new Logger({
      level: debugMode ? LogLevel.DEBUG : LogLevel.INFO,
      file: true,
      console: true
    });
  }
  return globalLogger;
}

/**
 * 初始化全局日志实例
 */
export function initLogger(config?: LoggerConfig): Logger {
  globalLogger = new Logger(config);
  return globalLogger;
}

/**
 * 快捷方法：普通日志
 */
export function log(message: string, data?: any): void {
  getLogger().log(message, data);
}

/**
 * 快捷方法：信息日志
 */
export function info(message: string, data?: any): void {
  getLogger().info(message, data);
}

/**
 * 快捷方法：警告日志
 */
export function warn(message: string, data?: any): void {
  getLogger().warn(message, data);
}

/**
 * 快捷方法：错误日志
 */
export function error(message: string, data?: any): void {
  getLogger().error(message, data);
}

/**
 * 快捷方法：调试日志
 */
export function debug(message: string, data?: any): void {
  getLogger().debug(message, data);
}

// 导出便捷方法
export default Logger;