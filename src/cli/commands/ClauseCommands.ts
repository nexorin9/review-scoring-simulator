/**
 * 条款管理命令模块
 * 提供条款库的查看、添加、修改、删除等管理功能
 */

import * as path from 'path';
import { ClauseLibrary, ClauseLibraryData } from '../../core/ClauseLibrary';
import { Clause, SubClause } from '../../types';
import {
  displayResult,
  displaySuccess,
  displayError,
  displayInfo,
  displayLine,
  askConfirm,
  createInterface,
  askQuestion
} from '../ui';

/**
 * 条款管理命令类
 */
export class ClauseCommands {
  private library: ClauseLibrary | null = null;
  private libraryPath: string = '';

  /**
   * 加载条款库
   */
  load(libraryPath: string): void {
    try {
      this.library = new ClauseLibrary();
      this.library.loadClauseLibraryFromJson(libraryPath);
      this.libraryPath = libraryPath;
      displaySuccess(`条款库加载成功: ${libraryPath}`);
      displayInfo(`共 ${this.library.getClauseCount()} 条评审条款`);
    } catch (error) {
      displayError('加载条款库失败', error as Error);
      throw error;
    }
  }

  /**
   * 获取当前条款库
   */
  getLibrary(): ClauseLibrary | null {
    return this.library;
  }

  /**
   * 查看所有条款
   */
  listAll(): void {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    const clauses = this.library.getAllClauses();
    displayResult('评审条款列表', {
      total: clauses.length,
      clauses: clauses.map(c => ({
        id: c.id,
        name: c.name,
        category: c.category,
        subClauseCount: c.subClauses.length
      }))
    });
  }

  /**
   * 按类别查看条款
   */
  listByCategory(category: string): void {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    const clauses = this.library.getClausesByCategory(category);
    if (clauses.length === 0) {
      displayInfo(`没有找到类别 "${category}" 的条款`);
      return;
    }

    displayResult(`类别 "${category}" 的条款列表`, {
      total: clauses.length,
      clauses: clauses.map(c => ({
        id: c.id,
        name: c.name,
        subClauseCount: c.subClauses.length
      }))
    });
  }

  /**
   * 查看所有类别
   */
  listCategories(): void {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    const categories = this.library.getAllCategories();
    displayResult('所有评审类别', {
      total: categories.length,
      categories: categories.map(c => {
        const count = this.library!.getClausesByCategory(c).length;
        return { category: c, count };
      })
    });
  }

  /**
   * 查看单个条款详情
   */
  showDetail(clauseId: string): void {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    const clause = this.library.getClauseById(clauseId);
    if (!clause) {
      displayError(`未找到条款: ${clauseId}`);
      return;
    }

    displayResult(`条款详情: ${clauseId}`, {
      id: clause.id,
      name: clause.name,
      category: clause.category,
      checkMethod: clause.checkMethod,
      weight: clause.weight,
      subClauses: clause.subClauses.map(sub => ({
        id: sub.id,
        name: sub.name,
        checkPoints: sub.checkPoints
      }))
    });
  }

  /**
   * 添加条款（交互式）
   */
  async addInteractive(): Promise<void> {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    const rl = createInterface();

    try {
      displayLine();
      console.log('添加新条款');
      displayLine();

      const id = await askQuestion('条款编号 (如 1.2.3): ', rl);
      const name = await askQuestion('条款名称: ', rl);
      const category = await askQuestion('评审类别: ', rl);
      const checkMethod = await askQuestion('检查方法: ', rl);
      const weightBaseStr = await askQuestion('基础权重 (0-1): ', rl);
      const weightUrgencyStr = await askQuestion('紧急程度 (1-5): ', rl);

      const weightBase = parseFloat(weightBaseStr) || 0.5;
      const weightUrgency = parseInt(weightUrgencyStr) || 3;

      const newClause: Clause = {
        id,
        name,
        category,
        checkMethod,
        weight: {
          base: weightBase,
          historicalLossRate: 0,
          urgency: weightUrgency
        },
        subClauses: []
      };

      const confirm = await askConfirm('确认添加此条款?', rl);
      if (confirm) {
        this.library.addClause(newClause);
        displaySuccess(`条款 ${id} 添加成功`);
      } else {
        displayInfo('已取消添加');
      }
    } finally {
      rl.close();
    }
  }

  /**
   * 更新条款（交互式）
   */
  async updateInteractive(clauseId: string): Promise<void> {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    const existingClause = this.library.getClauseById(clauseId);
    if (!existingClause) {
      displayError(`未找到条款: ${clauseId}`);
      return;
    }

    const rl = createInterface();

    try {
      displayLine();
      console.log(`更新条款: ${clauseId}`);
      console.log('(直接回车保留原值)');
      displayLine();

      const name = await askQuestion(`条款名称 [${existingClause.name}]: `, rl);
      const category = await askQuestion(`评审类别 [${existingClause.category}]: `, rl);
      const checkMethod = await askQuestion(`检查方法 [${existingClause.checkMethod}]: `, rl);
      const weightBaseStr = await askQuestion(`基础权重 [${existingClause.weight.base}]: `, rl);
      const weightUrgencyStr = await askQuestion(`紧急程度 [${existingClause.weight.urgency}]: `, rl);

      const updates: Partial<Clause> = {};
      if (name) updates.name = name;
      if (category) updates.category = category;
      if (checkMethod) updates.checkMethod = checkMethod;
      if (weightBaseStr) updates.weight = {
        ...existingClause.weight,
        base: parseFloat(weightBaseStr)
      };
      if (weightUrgencyStr) {
        if (!updates.weight) updates.weight = { ...existingClause.weight };
        updates.weight.urgency = parseInt(weightUrgencyStr);
      }

      const confirm = await askConfirm('确认更新此条款?', rl);
      if (confirm) {
        this.library.updateClause(clauseId, updates);
        displaySuccess(`条款 ${clauseId} 更新成功`);
      } else {
        displayInfo('已取消更新');
      }
    } finally {
      rl.close();
    }
  }

  /**
   * 删除条款
   */
  async delete(clauseId: string): Promise<void> {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    if (!this.library.hasClause(clauseId)) {
      displayError(`未找到条款: ${clauseId}`);
      return;
    }

    const rl = createInterface();
    try {
      const confirm = await askConfirm(`确认删除条款 ${clauseId}?`, rl);
      if (confirm) {
        this.library.deleteClause(clauseId);
        displaySuccess(`条款 ${clauseId} 已删除`);
      } else {
        displayInfo('已取消删除');
      }
    } finally {
      rl.close();
    }
  }

  /**
   * 保存条款库
   */
  save(savePath?: string): void {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    const targetPath = savePath || this.libraryPath;
    try {
      this.library.saveClauseLibraryToJson(targetPath);
      displaySuccess(`条款库已保存: ${targetPath}`);
    } catch (error) {
      displayError('保存条款库失败', error as Error);
      throw error;
    }
  }

  /**
   * 搜索条款
   */
  search(keyword: string): void {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    const allClauses = this.library.getAllClauses();
    const lowerKeyword = keyword.toLowerCase();

    const matched = allClauses.filter(clause =>
      clause.id.toLowerCase().includes(lowerKeyword) ||
      clause.name.toLowerCase().includes(lowerKeyword) ||
      clause.category.toLowerCase().includes(lowerKeyword) ||
      clause.checkMethod.toLowerCase().includes(lowerKeyword)
    );

    if (matched.length === 0) {
      displayInfo(`没有找到包含 "${keyword}" 的条款`);
      return;
    }

    displayResult(`搜索结果: "${keyword}"`, {
      total: matched.length,
      clauses: matched.map(c => ({
        id: c.id,
        name: c.name,
        category: c.category
      }))
    });
  }

  /**
   * 验证条款库
   */
  validate(): void {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    const allClauses = this.library.getAllClauses();
    const validationData: ClauseLibraryData = {
      version: '1.0',
      reviewType: '等级评审',
      clauses: allClauses,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const errors = this.library.validateClauseLibrary(validationData);
    if (errors.length === 0) {
      displaySuccess('条款库验证通过');
    } else {
      displayError('条款库验证失败');
      console.log('\n错误列表:');
      errors.forEach((err, idx) => {
        console.log(`  ${idx + 1}. [${err.type}] ${err.message}`);
        if (err.clauseId) console.log(`     条款ID: ${err.clauseId}`);
      });
    }
  }

  /**
   * 获取条款库统计信息
   */
  getStats(): void {
    if (!this.library) {
      displayError('条款库未加载');
      return;
    }

    const allClauses = this.library.getAllClauses();
    const categories = this.library.getAllCategories();

    // 统计每个类别的条款数
    const categoryStats = categories.map(cat => ({
      category: cat,
      count: this.library!.getClausesByCategory(cat).length
    }));

    // 统计子条款总数
    const totalSubClauses = allClauses.reduce((sum, c) => sum + c.subClauses.length, 0);

    displayResult('条款库统计', {
      totalClauses: allClauses.length,
      totalSubClauses,
      totalCategories: categories.length,
      avgSubClausesPerClause: (totalSubClauses / allClauses.length).toFixed(2),
      categories: categoryStats
    });
  }
}
