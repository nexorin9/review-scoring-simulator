/**
 * 条款库管理模块单元测试
 */

import { ClauseLibrary, ClauseLibraryData } from '../../src/core/ClauseLibrary';
import { Clause, SubClause, Weight } from '../../src/types';
import * as fs from 'fs';
import * as path from 'path';

// 测试数据目录
const testDataDir = path.join(__dirname, '../test-data');

// 创建有效的测试条款库数据
function createValidClauseLibraryData(): ClauseLibraryData {
  return {
    version: '1.0',
    reviewType: '等级评审',
    reviewLevel: '三级甲等',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    clauses: [
      {
        id: '1.1.1',
        name: '医疗质量管理组织与制度',
        checkMethod: '查看组织架构、查阅制度文件',
        category: '医疗质量管理',
        weight: {
          base: 0.9,
          historicalLossRate: 0.12,
          urgency: 5,
          category: '核心条款'
        },
        subClauses: [
          {
            id: '1.1.1.1',
            name: '有健全的医疗质量管理组织',
            checkMethod: '查看组织架构图',
            weight: 0.4,
            expectedMaterials: ['组织架构图'],
            checkPoints: ['组织架构是否完整']
          }
        ]
      }
    ]
  };
}

// 创建测试条款库文件
function createTestClauseLibraryFile(data: ClauseLibraryData, filename: string = 'test-clause-library.json'): string {
  if (!fs.existsSync(testDataDir)) {
    fs.mkdirSync(testDataDir, { recursive: true });
  }
  const filePath = path.join(testDataDir, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  return filePath;
}

describe('ClauseLibrary', () => {
  let library: ClauseLibrary;

  beforeEach(() => {
    library = new ClauseLibrary();
  });

  afterEach(() => {
    // 清理测试文件
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
  });

  describe('loadClauseLibraryFromJson', () => {
    it('应该成功加载有效的条款库JSON文件', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);

      const result = library.loadClauseLibraryFromJson(filePath);

      expect(result).toBeDefined();
      expect(result.version).toBe('1.0');
      expect(result.reviewType).toBe('等级评审');
      expect(result.clauses).toHaveLength(1);
      expect(result.clauses[0].id).toBe('1.1.1');
    });

    it('应该抛出错误当文件不存在时', () => {
      expect(() => {
        library.loadClauseLibraryFromJson('/non/existent/path.json');
      }).toThrow('条款库文件不存在');
    });

    it('应该抛出错误当JSON格式无效时', () => {
      if (!fs.existsSync(testDataDir)) {
        fs.mkdirSync(testDataDir, { recursive: true });
      }
      const invalidFilePath = path.join(testDataDir, 'invalid.json');
      fs.writeFileSync(invalidFilePath, 'not valid json {', 'utf-8');

      expect(() => {
        library.loadClauseLibraryFromJson(invalidFilePath);
      }).toThrow();
    });

    it('应该抛出错误当条款库验证失败时', () => {
      const invalidData: ClauseLibraryData = {
        version: '1.0',
        reviewType: '等级评审',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        clauses: [
          {
            id: '', // 无效：缺少id
            name: '测试条款',
            checkMethod: '查看',
            category: '测试',
            weight: {
              base: 0.9,
              historicalLossRate: 0.1,
              urgency: 3
            },
            subClauses: []
          }
        ]
      };
      const filePath = createTestClauseLibraryFile(invalidData);

      expect(() => {
        library.loadClauseLibraryFromJson(filePath);
      }).toThrow('条款库验证失败');
    });
  });

  describe('validateClauseLibrary', () => {
    it('应该验证通过有效的条款库', () => {
      const data = createValidClauseLibraryData();
      const errors = library.validateClauseLibrary(data);
      expect(errors).toHaveLength(0);
    });

    it('应该报告缺少version字段的错误', () => {
      const data = createValidClauseLibraryData();
      delete (data as any).version;
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.message.includes('version'))).toBe(true);
    });

    it('应该报告缺少reviewType字段的错误', () => {
      const data = createValidClauseLibraryData();
      delete (data as any).reviewType;
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.message.includes('reviewType'))).toBe(true);
    });

    it('应该报告缺少clauses字段的错误', () => {
      const data = createValidClauseLibraryData();
      delete (data as any).clauses;
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.message.includes('clauses'))).toBe(true);
    });

    it('应该报告条款缺少name字段的错误', () => {
      const data = createValidClauseLibraryData();
      data.clauses[0].name = '';
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.message.includes('name'))).toBe(true);
    });

    it('应该报告条款缺少checkMethod字段的错误', () => {
      const data = createValidClauseLibraryData();
      data.clauses[0].checkMethod = '';
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.message.includes('checkMethod'))).toBe(true);
    });

    it('应该报告条款缺少category字段的错误', () => {
      const data = createValidClauseLibraryData();
      data.clauses[0].category = '';
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.message.includes('category'))).toBe(true);
    });

    it('应该报告条款缺少weight字段的错误', () => {
      const data = createValidClauseLibraryData();
      data.clauses[0].weight = undefined as any;
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.message.includes('weight'))).toBe(true);
    });

    it('应该报告weight.base无效的错误', () => {
      const data = createValidClauseLibraryData();
      data.clauses[0].weight.base = 1.5; // 无效：超过1
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.message.includes('weight.base'))).toBe(true);
    });

    it('应该报告条款ID重复的错误', () => {
      const data = createValidClauseLibraryData();
      data.clauses.push({ ...data.clauses[0] }); // 复制同样的条款，ID重复
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.type === 'duplicate_id')).toBe(true);
    });

    it('应该报告子条款ID重复的错误', () => {
      const data = createValidClauseLibraryData();
      data.clauses[0].subClauses.push({
        ...data.clauses[0].subClauses[0],
        id: data.clauses[0].subClauses[0].id // 重复的子条款ID
      });
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.type === 'duplicate_id')).toBe(true);
    });

    it('应该报告子条款缺少name字段的错误', () => {
      const data = createValidClauseLibraryData();
      data.clauses[0].subClauses[0].name = '';
      const errors = library.validateClauseLibrary(data);
      expect(errors.some(e => e.message.includes('子条款') && e.message.includes('name'))).toBe(true);
    });
  });

  describe('getClauseById', () => {
    it('应该返回存在的条款', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const clause = library.getClauseById('1.1.1');

      expect(clause).toBeDefined();
      expect(clause?.id).toBe('1.1.1');
      expect(clause?.name).toBe('医疗质量管理组织与制度');
    });

    it('应该返回undefined当条款不存在时', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const clause = library.getClauseById('99.99.99');

      expect(clause).toBeUndefined();
    });
  });

  describe('addClause', () => {
    it('应该成功添加新条款', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const newClause: Clause = {
        id: '2.1.1',
        name: '护理人员配置',
        checkMethod: '查看配置表',
        category: '护理管理',
        weight: {
          base: 0.85,
          historicalLossRate: 0.08,
          urgency: 4
        },
        subClauses: []
      };

      library.addClause(newClause);

      const clause = library.getClauseById('2.1.1');
      expect(clause).toBeDefined();
      expect(clause?.name).toBe('护理人员配置');
    });

    it('应该抛出错误当添加重复ID条款时', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const duplicateClause: Clause = {
        id: '1.1.1', // 已存在的ID
        name: '重复条款',
        checkMethod: '查看',
        category: '测试',
        weight: {
          base: 0.5,
          historicalLossRate: 0.1,
          urgency: 3
        },
        subClauses: []
      };

      expect(() => {
        library.addClause(duplicateClause);
      }).toThrow('条款ID已存在');
    });

    it('应该抛出错误当添加无效条款时', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const invalidClause: Clause = {
        id: '2.1.2',
        name: '', // 无效：空名称
        checkMethod: '查看',
        category: '测试',
        weight: {
          base: 0.5,
          historicalLossRate: 0.1,
          urgency: 3
        },
        subClauses: []
      };

      expect(() => {
        library.addClause(invalidClause);
      }).toThrow('条款验证失败');
    });
  });

  describe('updateClause', () => {
    it('应该成功更新条款', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      library.updateClause('1.1.1', { name: '更新后的名称' });

      const clause = library.getClauseById('1.1.1');
      expect(clause?.name).toBe('更新后的名称');
    });

    it('应该抛出错误当更新不存在的条款时', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      expect(() => {
        library.updateClause('99.99.99', { name: '新名称' });
      }).toThrow('条款不存在');
    });

    it('应该保持条款ID不可更改', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      library.updateClause('1.1.1', { id: '999.999.999' } as any);

      const clause = library.getClauseById('1.1.1');
      expect(clause?.id).toBe('1.1.1'); // ID应该保持不变
    });
  });

  describe('getAllClauses', () => {
    it('应该返回所有条款', () => {
      const data = createValidClauseLibraryData();
      data.clauses.push({
        id: '2.1.1',
        name: '第二个条款',
        checkMethod: '查看',
        category: '测试',
        weight: {
          base: 0.8,
          historicalLossRate: 0.1,
          urgency: 3
        },
        subClauses: []
      });
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const clauses = library.getAllClauses();

      expect(clauses).toHaveLength(2);
    });
  });

  describe('hasClause', () => {
    it('应该返回true当条款存在时', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      expect(library.hasClause('1.1.1')).toBe(true);
    });

    it('应该返回false当条款不存在时', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      expect(library.hasClause('99.99.99')).toBe(false);
    });
  });

  describe('deleteClause', () => {
    it('应该成功删除条款', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const result = library.deleteClause('1.1.1');

      expect(result).toBe(true);
      expect(library.hasClause('1.1.1')).toBe(false);
    });

    it('应该返回false当删除不存在的条款时', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const result = library.deleteClause('99.99.99');

      expect(result).toBe(false);
    });
  });

  describe('getClauseCount', () => {
    it('应该返回正确的条款数量', () => {
      const data = createValidClauseLibraryData();
      data.clauses.push({
        id: '2.1.1',
        name: '第二个条款',
        checkMethod: '查看',
        category: '测试',
        weight: {
          base: 0.8,
          historicalLossRate: 0.1,
          urgency: 3
        },
        subClauses: []
      });
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      expect(library.getClauseCount()).toBe(2);
    });
  });

  describe('getClausesByCategory', () => {
    it('应该返回指定类别的条款', () => {
      const data = createValidClauseLibraryData();
      data.clauses.push({
        id: '2.1.1',
        name: '护理条款',
        checkMethod: '查看',
        category: '护理管理',
        weight: {
          base: 0.8,
          historicalLossRate: 0.1,
          urgency: 3
        },
        subClauses: []
      });
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const clauses = library.getClausesByCategory('医疗质量管理');

      expect(clauses).toHaveLength(1);
      expect(clauses[0].category).toBe('医疗质量管理');
    });
  });

  describe('getAllCategories', () => {
    it('应该返回所有唯一类别', () => {
      const data = createValidClauseLibraryData();
      data.clauses.push({
        id: '2.1.1',
        name: '护理条款',
        checkMethod: '查看',
        category: '护理管理',
        weight: {
          base: 0.8,
          historicalLossRate: 0.1,
          urgency: 3
        },
        subClauses: []
      });
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const categories = library.getAllCategories();

      expect(categories).toContain('医疗质量管理');
      expect(categories).toContain('护理管理');
      expect(categories).toHaveLength(2);
    });
  });

  describe('clear', () => {
    it('应该清空所有条款', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      library.clear();

      expect(library.getClauseCount()).toBe(0);
    });
  });

  describe('saveClauseLibraryToJson', () => {
    it('应该成功保存条款库到文件', () => {
      const data = createValidClauseLibraryData();
      const filePath = createTestClauseLibraryFile(data);
      library.loadClauseLibraryFromJson(filePath);

      const outputPath = path.join(testDataDir, 'saved-library.json');
      library.saveClauseLibraryToJson(outputPath);

      expect(fs.existsSync(outputPath)).toBe(true);

      // 验证保存的内容可以重新加载
      const newLibrary = new ClauseLibrary();
      newLibrary.loadClauseLibraryFromJson(outputPath);
      expect(newLibrary.getClauseCount()).toBe(1);
    });
  });
});
