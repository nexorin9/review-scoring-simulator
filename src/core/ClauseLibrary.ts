/**
 * 条款库管理模块
 * 实现评审条款的加载、解析、验证和持久化
 */

import * as fs from 'fs';
import * as path from 'path';
import { Clause, SubClause, Weight } from '../types';

/**
 * 条款库数据
 */
export interface ClauseLibraryData {
  /** 版本 */
  version: string;
  /** 评审类型 */
  reviewType: string;
  /** 评审级别 */
  reviewLevel?: string;
  /** 条款数组 */
  clauses: Clause[];
  /** 创建时间 */
  createdAt: string;
  /** 更新时间 */
  updatedAt: string;
}

/**
 * 条款库验证错误
 */
export interface ValidationError {
  /** 错误类型 */
  type: 'missing_field' | 'invalid_field' | 'duplicate_id' | 'invalid_structure';
  /** 条款ID */
  clauseId?: string;
  /** 子条款ID */
  subClauseId?: string;
  /** 错误描述 */
  message: string;
}

/**
 * 条款库类
 */
export class ClauseLibrary {
  private clauses: Map<string, Clause> = new Map();
  private metadata: Partial<ClauseLibraryData> = {};

  constructor() {}

  /**
   * 从 JSON 文件加载条款库
   */
  loadClauseLibraryFromJson(filePath: string): ClauseLibraryData {
    // 检查文件是否存在
    if (!fs.existsSync(filePath)) {
      throw new Error(`条款库文件不存在: ${filePath}`);
    }

    // 读取文件内容
    const content = fs.readFileSync(filePath, 'utf-8');
    const data: ClauseLibraryData = JSON.parse(content);

    // 验证数据
    const errors = this.validateClauseLibrary(data);
    if (errors.length > 0) {
      const errorMessages = errors.map(e => `${e.type}: ${e.message}`).join('\n');
      throw new Error(`条款库验证失败:\n${errorMessages}`);
    }

    // 加载条款到 Map
    this.clauses.clear();
    for (const clause of data.clauses) {
      this.clauses.set(clause.id, clause);
    }

    // 保存元数据
    this.metadata = {
      version: data.version,
      reviewType: data.reviewType,
      reviewLevel: data.reviewLevel,
    };

    return data;
  }

  /**
   * 验证条款库完整性
   */
  validateClauseLibrary(data: ClauseLibraryData): ValidationError[] {
    const errors: ValidationError[] = [];

    // 检查顶层字段
    if (!data.version) {
      errors.push({
        type: 'missing_field',
        message: '缺少 version 字段',
      });
    }

    if (!data.reviewType) {
      errors.push({
        type: 'missing_field',
        message: '缺少 reviewType 字段',
      });
    }

    if (!Array.isArray(data.clauses)) {
      errors.push({
        type: 'missing_field',
        message: '缺少 clauses 字段或 clauses 不是数组',
      });
      return errors;
    }

    // 检查条款ID唯一性
    const clauseIds = new Set<string>();
    const subClauseIds = new Set<string>();

    for (const clause of data.clauses) {
      // 检查条款必填字段
      if (!clause.id) {
        errors.push({
          type: 'missing_field',
          clauseId: clause.id,
          message: `条款缺少 id 字段`,
        });
      } else {
        if (clauseIds.has(clause.id)) {
          errors.push({
            type: 'duplicate_id',
            clauseId: clause.id,
            message: `条款ID重复: ${clause.id}`,
          });
        }
        clauseIds.add(clause.id);
      }

      if (!clause.name) {
        errors.push({
          type: 'missing_field',
          clauseId: clause.id,
          message: `条款 ${clause.id || '未知'} 缺少 name 字段`,
        });
      }

      if (!clause.checkMethod) {
        errors.push({
          type: 'missing_field',
          clauseId: clause.id,
          message: `条款 ${clause.id || '未知'} 缺少 checkMethod 字段`,
        });
      }

      if (!clause.category) {
        errors.push({
          type: 'missing_field',
          clauseId: clause.id,
          message: `条款 ${clause.id || '未知'} 缺少 category 字段`,
        });
      }

      // 验证权重
      if (!clause.weight) {
        errors.push({
          type: 'missing_field',
          clauseId: clause.id,
          message: `条款 ${clause.id || '未知'} 缺少 weight 字段`,
        });
      } else {
        if (typeof clause.weight.base !== 'number' || clause.weight.base < 0 || clause.weight.base > 1) {
          errors.push({
            type: 'invalid_field',
            clauseId: clause.id,
            message: `条款 ${clause.id} 的 weight.base 必须是 0-1 之间的数字`,
          });
        }
        if (typeof clause.weight.historicalLossRate !== 'number' || clause.weight.historicalLossRate < 0 || clause.weight.historicalLossRate > 1) {
          errors.push({
            type: 'invalid_field',
            clauseId: clause.id,
            message: `条款 ${clause.id} 的 weight.historicalLossRate 必须是 0-1 之间的数字`,
          });
        }
        if (typeof clause.weight.urgency !== 'number' || clause.weight.urgency < 1 || clause.weight.urgency > 5) {
          errors.push({
            type: 'invalid_field',
            clauseId: clause.id,
            message: `条款 ${clause.id} 的 weight.urgency 必须是 1-5 之间的数字`,
          });
        }
      }

      // 验证子条款
      if (!Array.isArray(clause.subClauses)) {
        errors.push({
          type: 'invalid_structure',
          clauseId: clause.id,
          message: `条款 ${clause.id} 的 subClauses 必须是数组`,
        });
      } else {
        for (const subClause of clause.subClauses) {
          if (!subClause.id) {
            errors.push({
              type: 'missing_field',
              clauseId: clause.id,
              message: `条款 ${clause.id} 的子条款缺少 id 字段`,
            });
          } else {
            const fullId = `${clause.id}.${subClause.id}`;
            if (subClauseIds.has(fullId)) {
              errors.push({
                type: 'duplicate_id',
                clauseId: clause.id,
                subClauseId: subClause.id,
                message: `子条款ID重复: ${fullId}`,
              });
            }
            subClauseIds.add(fullId);
          }

          if (!subClause.name) {
            errors.push({
              type: 'missing_field',
              clauseId: clause.id,
              subClauseId: subClause.id,
              message: `条款 ${clause.id} 的子条款 ${subClause.id || '未知'} 缺少 name 字段`,
            });
          }
        }
      }
    }

    return errors;
  }

  /**
   * 添加条款
   */
  addClause(clause: Clause): void {
    if (this.clauses.has(clause.id)) {
      throw new Error(`条款ID已存在: ${clause.id}`);
    }

    // 验证条款结构
    const errors = this.validateClauseLibrary({
      version: '1.0',
      reviewType: this.metadata.reviewType || '等级评审',
      clauses: [clause],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    if (errors.length > 0) {
      const errorMessages = errors.map(e => `${e.type}: ${e.message}`).join('\n');
      throw new Error(`条款验证失败:\n${errorMessages}`);
    }

    this.clauses.set(clause.id, clause);
  }

  /**
   * 更新条款
   */
  updateClause(clauseId: string, updates: Partial<Clause>): void {
    const existingClause = this.clauses.get(clauseId);
    if (!existingClause) {
      throw new Error(`条款不存在: ${clauseId}`);
    }

    const updatedClause: Clause = {
      ...existingClause,
      ...updates,
      id: clauseId, // 保证ID不可更改
    };

    // 验证更新后的条款
    const errors = this.validateClauseLibrary({
      version: '1.0',
      reviewType: this.metadata.reviewType || '等级评审',
      clauses: [updatedClause],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    if (errors.length > 0) {
      const errorMessages = errors.map(e => `${e.type}: ${e.message}`).join('\n');
      throw new Error(`条款验证失败:\n${errorMessages}`);
    }

    this.clauses.set(clauseId, updatedClause);
  }

  /**
   * 保存条款库到文件
   */
  saveClauseLibraryToJson(filePath: string): void {
    const data: ClauseLibraryData = {
      version: this.metadata.version || '1.0',
      reviewType: this.metadata.reviewType || '等级评审',
      reviewLevel: this.metadata.reviewLevel,
      clauses: Array.from(this.clauses.values()),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // 确保目录存在
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // 写入文件
    const content = JSON.stringify(data, null, 2);
    fs.writeFileSync(filePath, content, 'utf-8');
  }

  /**
   * 按ID查询条款
   */
  getClauseById(clauseId: string): Clause | undefined {
    return this.clauses.get(clauseId);
  }

  /**
   * 获取所有条款
   */
  getAllClauses(): Clause[] {
    return Array.from(this.clauses.values());
  }

  /**
   * 按类别获取条款
   */
  getClausesByCategory(category: string): Clause[] {
    return Array.from(this.clauses.values()).filter(
      clause => clause.category === category
    );
  }

  /**
   * 获取条款总数
   */
  getClauseCount(): number {
    return this.clauses.size;
  }

  /**
   * 获取所有类别
   */
  getAllCategories(): string[] {
    const categories = new Set<string>();
    for (const clause of this.clauses.values()) {
      categories.add(clause.category);
    }
    return Array.from(categories);
  }

  /**
   * 删除条款
   */
  deleteClause(clauseId: string): boolean {
    return this.clauses.delete(clauseId);
  }

  /**
   * 清空条款库
   */
  clear(): void {
    this.clauses.clear();
  }

  /**
   * 检查条款是否存在
   */
  hasClause(clauseId: string): boolean {
    return this.clauses.has(clauseId);
  }
}

/**
 * 创建条款库实例
 */
export function createClauseLibrary(): ClauseLibrary {
  return new ClauseLibrary();
}

/**
 * 从文件加载条款库
 */
export function loadClauseLibrary(filePath: string): ClauseLibrary {
  const library = new ClauseLibrary();
  library.loadClauseLibraryFromJson(filePath);
  return library;
}
