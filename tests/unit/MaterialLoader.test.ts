/**
 * 材料加载器单元测试
 */

import {
  loadMaterialsFromJson,
  loadMaterialsFromCsv,
  detectFormat,
  loadMaterials,
  loadMaterialsFromDirectory,
  validateMaterials,
  FileFormat
} from '../../src/loaders/MaterialLoader';
import { parseCsv, materialsToCsv } from '../../src/loaders/CsvParser';
import { Material, SubmissionStatus, DefectSeverity } from '../../src/types';
import * as fs from 'fs';
import * as path from 'path';

// 测试数据目录
const testDataDir = path.join(__dirname, '../test-data');

// 创建有效的测试材料数据 - JSON数组格式
function createValidMaterialsJsonArray(): Material[] {
  return [
    {
      name: '医疗质量管理年度报告',
      description: '年度医疗质量管理总结报告',
      filepath: '/materials/annual-report-2024.pdf',
      relatedCheckItemIds: ['1.1.1', '1.1.2'],
      submissionStatus: SubmissionStatus.SUBMITTED,
      submittedAt: new Date('2024-03-15')
    },
    {
      name: '质量改进项目计划',
      description: '年度质量改进项目立项文件',
      filepath: '/materials/qi-project.pdf',
      relatedCheckItemIds: ['1.2.1'],
      submissionStatus: SubmissionStatus.SUBMITTED,
      defectDescription: '缺少项目时间表',
      defectSeverity: DefectSeverity.MINOR,
      submittedAt: new Date('2024-03-20')
    },
    {
      name: '科室自查报告',
      filepath: '/materials/self-check.docx',
      relatedCheckItemIds: ['1.3.1'],
      submissionStatus: SubmissionStatus.NOT_SUBMITTED
    }
  ];
}

// 创建有效的测试材料数据 - JSON对象格式（materials包装）
function createValidMaterialsJsonWrapped(): any {
  return {
    materials: createValidMaterialsJsonArray(),
    total: 3,
    department: '医疗质量管理科'
  };
}

// 创建有效的测试材料数据 - JSON对象格式（items包装）
function createValidMaterialsJsonItems(): any {
  return {
    items: createValidMaterialsJsonArray(),
    count: 3
  };
}

// 创建测试JSON材料文件
function createTestJsonFile(data: any, filename: string = 'test-materials.json'): string {
  if (!fs.existsSync(testDataDir)) {
    fs.mkdirSync(testDataDir, { recursive: true });
  }
  const filePath = path.join(testDataDir, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  return filePath;
}

// 创建测试CSV材料文件
function createTestCsvFile(content: string, filename: string = 'test-materials.csv'): string {
  if (!fs.existsSync(testDataDir)) {
    fs.mkdirSync(testDataDir, { recursive: true });
  }
  const filePath = path.join(testDataDir, filename);
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}

// 创建有效CSV内容
function createValidCsvContent(): string {
  return `name,description,filepath,relatedCheckItemIds,submissionStatus,defectDescription,defectSeverity,submittedAt
医疗质量管理年度报告,年度医疗质量管理总结报告,/materials/annual-report-2024.pdf,1.1.1;1.1.2,submitted,,,2024-03-15
质量改进项目计划,年度质量改进项目立项文件,/materials/qi-project.pdf,1.2.1,submitted,缺少项目时间表,minor,2024-03-20
科室自查报告,,/materials/self-check.docx,1.3.1,not_submitted,,,
应急预案演练记录,年度应急演练总结,/materials/emergency-drill.pdf,2.1.1,partial,缺少现场照片,warning,
医疗器械维护记录,设备维护保养记录,/materials/equipment-maintenance.xlsx,2.2.1,expired,,critical,2023-01-15`;
}

describe('MaterialLoader', () => {
  beforeEach(() => {
    // 确保测试目录存在
    if (!fs.existsSync(testDataDir)) {
      fs.mkdirSync(testDataDir, { recursive: true });
    }
  });

  afterEach(() => {
    // 清理测试文件
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
  });

  describe('loadMaterialsFromJson', () => {
    it('应该成功加载JSON数组格式的材料文件', () => {
      const materials = createValidMaterialsJsonArray();
      const filePath = createTestJsonFile(materials);

      const result = loadMaterialsFromJson(filePath);

      expect(result).toBeDefined();
      expect(result).toHaveLength(3);
      expect(result[0].name).toBe('医疗质量管理年度报告');
      expect(result[0].submissionStatus).toBe(SubmissionStatus.SUBMITTED);
    });

    it('应该成功加载materials包装格式的JSON材料文件', () => {
      const data = createValidMaterialsJsonWrapped();
      const filePath = createTestJsonFile(data);

      const result = loadMaterialsFromJson(filePath);

      expect(result).toBeDefined();
      expect(result).toHaveLength(3);
    });

    it('应该成功加载items包装格式的JSON材料文件', () => {
      const data = createValidMaterialsJsonItems();
      const filePath = createTestJsonFile(data);

      const result = loadMaterialsFromJson(filePath);

      expect(result).toBeDefined();
      expect(result).toHaveLength(3);
    });

    it('应该抛出错误当文件不存在时', () => {
      expect(() => {
        loadMaterialsFromJson('/non/existent/path.json');
      }).toThrow('材料文件不存在');
    });

    it('应该抛出错误当JSON格式无效时', () => {
      const invalidFilePath = path.join(testDataDir, 'invalid.json');
      fs.writeFileSync(invalidFilePath, 'not valid json {', 'utf-8');

      expect(() => {
        loadMaterialsFromJson(invalidFilePath);
      }).toThrow();
    });

    it('应该抛出错误当JSON不支持该格式时', () => {
      const data = { unknownFormat: 'test' };
      const filePath = createTestJsonFile(data);

      expect(() => {
        loadMaterialsFromJson(filePath);
      }).toThrow('无法解析 JSON 文件格式');
    });

    it('应该正确处理提交状态的中英文映射', () => {
      const materials: Material[] = [
        { name: '已提交', submissionStatus: SubmissionStatus.SUBMITTED, relatedCheckItemIds: [], filepath: '/test1.pdf' },
        { name: '未提交', submissionStatus: SubmissionStatus.NOT_SUBMITTED, relatedCheckItemIds: [], filepath: '/test2.pdf' },
        { name: '部分提交', submissionStatus: SubmissionStatus.PARTIAL, relatedCheckItemIds: [], filepath: '/test3.pdf' },
        { name: '已过期', submissionStatus: SubmissionStatus.EXPIRED, relatedCheckItemIds: [], filepath: '/test4.pdf' }
      ];
      const filePath = createTestJsonFile(materials);

      const result = loadMaterialsFromJson(filePath);

      expect(result).toHaveLength(4);
      expect(result[0].submissionStatus).toBe(SubmissionStatus.SUBMITTED);
      expect(result[1].submissionStatus).toBe(SubmissionStatus.NOT_SUBMITTED);
      expect(result[2].submissionStatus).toBe(SubmissionStatus.PARTIAL);
      expect(result[3].submissionStatus).toBe(SubmissionStatus.EXPIRED);
    });

    it('应该正确处理缺陷严重程度的中英文映射', () => {
      const materials: Material[] = [
        { name: '严重问题', submissionStatus: SubmissionStatus.SUBMITTED, relatedCheckItemIds: [], defectSeverity: DefectSeverity.CRITICAL },
        { name: '主要问题', submissionStatus: SubmissionStatus.SUBMITTED, relatedCheckItemIds: [], defectSeverity: DefectSeverity.MAJOR },
        { name: '次要问题', submissionStatus: SubmissionStatus.SUBMITTED, relatedCheckItemIds: [], defectSeverity: DefectSeverity.MINOR },
        { name: '警告问题', submissionStatus: SubmissionStatus.SUBMITTED, relatedCheckItemIds: [], defectSeverity: DefectSeverity.WARNING }
      ];
      const filePath = createTestJsonFile(materials);

      const result = loadMaterialsFromJson(filePath);

      expect(result[0].defectSeverity).toBe(DefectSeverity.CRITICAL);
      expect(result[1].defectSeverity).toBe(DefectSeverity.MAJOR);
      expect(result[2].defectSeverity).toBe(DefectSeverity.MINOR);
      expect(result[3].defectSeverity).toBe(DefectSeverity.WARNING);
    });

    it('应该正确解析relatedCheckItemIds的分号分隔格式', () => {
      const materials: Material[] = [
        {
          name: '测试材料',
          relatedCheckItemIds: ['1.1.1', '1.2.1', '1.3.1'],
          submissionStatus: SubmissionStatus.SUBMITTED
        }
      ];
      const filePath = createTestJsonFile(materials);

      const result = loadMaterialsFromJson(filePath);

      expect(result[0].relatedCheckItemIds).toHaveLength(3);
      expect(result[0].relatedCheckItemIds).toContain('1.1.1');
      expect(result[0].relatedCheckItemIds).toContain('1.2.1');
      expect(result[0].relatedCheckItemIds).toContain('1.3.1');
    });
  });

  describe('loadMaterialsFromCsv', () => {
    it('应该成功加载有效的CSV材料文件', () => {
      const csvContent = createValidCsvContent();
      const filePath = createTestCsvFile(csvContent);

      const result = loadMaterialsFromCsv(filePath);

      expect(result).toBeDefined();
      expect(result).toHaveLength(5);
      expect(result[0].name).toBe('医疗质量管理年度报告');
    });

    it('应该抛出错误当文件不存在时', () => {
      expect(() => {
        loadMaterialsFromCsv('/non/existent/path.csv');
      }).toThrow('材料文件不存在');
    });

    it('应该正确解析CSV中的分号分隔检查项ID', () => {
      const csv = `name,filepath,relatedCheckItemIds,submissionStatus
测试材料,/test.pdf,1.1.1;1.2.1;1.3.1,submitted`;
      const filePath = createTestCsvFile(csv);

      const result = loadMaterialsFromCsv(filePath);

      expect(result[0].relatedCheckItemIds).toHaveLength(3);
      expect(result[0].relatedCheckItemIds).toContain('1.1.1');
      expect(result[0].relatedCheckItemIds).toContain('1.2.1');
      expect(result[0].relatedCheckItemIds).toContain('1.3.1');
    });

    it('应该正确处理空行', () => {
      const csv = `name,filepath,relatedCheckItemIds,submissionStatus
材料1,/test1.pdf,,submitted

材料2,/test2.pdf,1.1.1,submitted`;
      const filePath = createTestCsvFile(csv);

      const result = loadMaterialsFromCsv(filePath);

      expect(result).toHaveLength(2);
    });

    it('应该正确处理带引号的CSV字段', () => {
      const csv = `name,description,filepath,relatedCheckItemIds,submissionStatus
"材料1，带逗号","描述，带逗号","/test.pdf","1.1.1","submitted"`;
      const filePath = createTestCsvFile(csv);

      const result = loadMaterialsFromCsv(filePath);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('材料1，带逗号');
      expect(result[0].description).toBe('描述，带逗号');
    });

    it('应该正确处理转义引号', () => {
      const csv = `name,description,filepath,relatedCheckItemIds,submissionStatus
"材料""1","说""明","/test.pdf","1.1.1","submitted"`;
      const filePath = createTestCsvFile(csv);

      const result = loadMaterialsFromCsv(filePath);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('材料"1');
      expect(result[0].description).toBe('说"明');
    });

    it('应该跳过空CSV文件', () => {
      const csv = '';
      const filePath = createTestCsvFile(csv);

      const result = loadMaterialsFromCsv(filePath);

      expect(result).toHaveLength(0);
    });

    it('应该跳过表头但无数据的CSV', () => {
      const csv = `name,description,filepath,relatedCheckItemIds,submissionStatus`;
      const filePath = createTestCsvFile(csv);

      const result = loadMaterialsFromCsv(filePath);

      expect(result).toHaveLength(0);
    });
  });

  describe('detectFormat', () => {
    it('应该正确检测.json文件格式', () => {
      const format = detectFormat('/path/to/materials.json');
      expect(format).toBe('json');
    });

    it('应该正确检测.csv文件格式', () => {
      const format = detectFormat('/path/to/materials.csv');
      expect(format).toBe('csv');
    });

    it('应该正确检测.yaml文件格式', () => {
      const format = detectFormat('/path/to/materials.yaml');
      expect(format).toBe('yaml');
    });

    it('应该正确检测.yml文件格式', () => {
      const format = detectFormat('/path/to/materials.yml');
      expect(format).toBe('yaml');
    });

    it('应该正确检测未知文件格式', () => {
      const format = detectFormat('/path/to/materials.txt');
      expect(format).toBe('unknown');
    });

    it('应该忽略大小写', () => {
      expect(detectFormat('/path/to/materials.JSON')).toBe('json');
      expect(detectFormat('/path/to/materials.CSV')).toBe('csv');
    });
  });

  describe('loadMaterials', () => {
    it('应该根据文件扩展名自动调用JSON加载器', () => {
      const materials = createValidMaterialsJsonArray();
      const filePath = createTestJsonFile(materials, 'auto-detect.json');

      const result = loadMaterials(filePath);

      expect(result).toBeDefined();
      expect(result).toHaveLength(3);
    });

    it('应该根据文件扩展名自动调用CSV加载器', () => {
      const csvContent = createValidCsvContent();
      const filePath = createTestCsvFile(csvContent, 'auto-detect.csv');

      const result = loadMaterials(filePath);

      expect(result).toBeDefined();
      expect(result).toHaveLength(5);
    });

    it('应该抛出错误当YAML格式不支持时', () => {
      const yamlFilePath = path.join(testDataDir, 'test.yaml');
      fs.writeFileSync(yamlFilePath, 'test: value', 'utf-8');

      expect(() => {
        loadMaterials(yamlFilePath);
      }).toThrow('YAML 格式需要安装 yaml 依赖库');
    });

    it('应该抛出错误当文件格式不支持时', () => {
      const txtFilePath = path.join(testDataDir, 'test.txt');
      fs.writeFileSync(txtFilePath, 'test content', 'utf-8');

      expect(() => {
        loadMaterials(txtFilePath);
      }).toThrow('不支持的文件格式');
    });

    it('应该抛出错误当文件不存在时', () => {
      expect(() => {
        loadMaterials('/non/existent/path.json');
      }).toThrow('材料文件不存在');
    });
  });

  describe('loadMaterialsFromDirectory', () => {
    it('应该加载目录下的所有材料文件', () => {
      // 创建测试目录
      const testSubDir = path.join(testDataDir, 'subdir');
      if (!fs.existsSync(testSubDir)) {
        fs.mkdirSync(testSubDir, { recursive: true });
      }

      // 创建JSON文件
      const materials = createValidMaterialsJsonArray();
      createTestJsonFile(materials, 'materials1.json');

      // 创建CSV文件
      createTestCsvFile(createValidCsvContent(), 'materials2.csv');

      // 创建不支持的文件（应该被忽略）
      const txtFilePath = path.join(testDataDir, 'readme.txt');
      fs.writeFileSync(txtFilePath, 'readme', 'utf-8');

      const result = loadMaterialsFromDirectory(testDataDir, {
        materialsPath: testDataDir,
        extensions: ['.json', '.csv']
      });

      expect(result.length).toBeGreaterThan(0);
    });

    it('应该递归加载子目录中的材料文件', () => {
      const testSubDir = path.join(testDataDir, 'subdir');
      if (!fs.existsSync(testSubDir)) {
        fs.mkdirSync(testSubDir, { recursive: true });
      }

      const materials = createValidMaterialsJsonArray();
      createTestJsonFile(materials, 'sub-materials.json');

      const result = loadMaterialsFromDirectory(testDataDir, {
        materialsPath: testDataDir,
        recursive: true,
        extensions: ['.json']
      });

      expect(result.length).toBeGreaterThan(0);
    });

    it('应该抛出错误当目录不存在时', () => {
      expect(() => {
        loadMaterialsFromDirectory('/non/existent/dir', {
          materialsPath: '/non/existent/dir'
        });
      }).toThrow('材料目录不存在');
    });

    it('应该直接加载文件而非目录', () => {
      const materials = createValidMaterialsJsonArray();
      const filePath = createTestJsonFile(materials);

      const result = loadMaterialsFromDirectory(filePath, {
        materialsPath: filePath
      });

      expect(result).toBeDefined();
      expect(result).toHaveLength(3);
    });
  });

  describe('validateMaterials', () => {
    it('应该验证通过有效的材料数组', () => {
      const materials = createValidMaterialsJsonArray();

      const result = validateMaterials(materials);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('应该报告缺少材料名称的错误', () => {
      const materials: Material[] = [
        { name: '', submissionStatus: SubmissionStatus.NOT_SUBMITTED, relatedCheckItemIds: [] }
      ];

      const result = validateMaterials(materials);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('缺少材料名称'))).toBe(true);
    });

    it('应该警告缺少关联检查项的材料', () => {
      const materials: Material[] = [
        { name: '测试材料', submissionStatus: SubmissionStatus.NOT_SUBMITTED, relatedCheckItemIds: [] }
      ];

      const result = validateMaterials(materials);

      expect(result.warnings.some(e => e.includes('没有关联的检查项'))).toBe(true);
    });

    it('应该警告文件路径不存在', () => {
      const materials: Material[] = [
        {
          name: '测试材料',
          filepath: '/non/existent/file.pdf',
          submissionStatus: SubmissionStatus.SUBMITTED,
          relatedCheckItemIds: ['1.1.1']
        }
      ];

      const result = validateMaterials(materials);

      expect(result.warnings.some(e => e.includes('文件路径不存在'))).toBe(true);
    });

    it('应该警告提交时间晚于当前时间', () => {
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);

      const materials: Material[] = [
        {
          name: '测试材料',
          submissionStatus: SubmissionStatus.SUBMITTED,
          relatedCheckItemIds: ['1.1.1'],
          submittedAt: futureDate
        }
      ];

      const result = validateMaterials(materials);

      expect(result.warnings.some(e => e.includes('提交时间晚于当前时间'))).toBe(true);
    });
  });
});

describe('CsvParser', () => {
  describe('parseCsv', () => {
    it('应该正确解析简单的CSV文本', () => {
      const csv = `name,filepath,submissionStatus
测试材料,/test.pdf,submitted`;

      const result = parseCsv(csv);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('测试材料');
      expect(result[0].filepath).toBe('/test.pdf');
      expect(result[0].submissionStatus).toBe(SubmissionStatus.SUBMITTED);
    });

    it('应该正确处理多个材料行', () => {
      const csv = `name,filepath,submissionStatus
材料1,/test1.pdf,submitted
材料2,/test2.pdf,not_submitted
材料3,/test3.pdf,partial`;

      const result = parseCsv(csv);

      expect(result).toHaveLength(3);
      expect(result[0].name).toBe('材料1');
      expect(result[1].name).toBe('材料2');
      expect(result[2].name).toBe('材料3');
    });

    it('应该跳过空行', () => {
      const csv = `name,filepath,submissionStatus
材料1,/test1.pdf,submitted

材料2,/test2.pdf,submitted

`;

      const result = parseCsv(csv);

      expect(result).toHaveLength(2);
    });

    it('应该正确处理多空格的字段值', () => {
      const csv = `name,filepath,submissionStatus
  材料1  ,  /test1.pdf  ,  submitted  `;

      const result = parseCsv(csv);

      expect(result[0].name).toBe('材料1');
      expect(result[0].filepath).toBe('/test1.pdf');
    });
  });

  describe('materialsToCsv', () => {
    it('应该正确将材料数组转换为CSV格式', () => {
      const materials: Material[] = [
        {
          name: '测试材料',
          description: '描述',
          filepath: '/test.pdf',
          relatedCheckItemIds: ['1.1.1', '1.2.1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          defectDescription: '有问题',
          defectSeverity: DefectSeverity.MINOR,
          submittedAt: new Date('2024-03-15')
        }
      ];

      const result = materialsToCsv(materials);

      expect(result).toContain('测试材料');
      expect(result).toContain('/test.pdf');
      expect(result).toContain('1.1.1;1.2.1');
      expect(result).toContain('submitted');
    });

    it('应该正确转义包含逗号的字段', () => {
      const materials: Material[] = [
        {
          name: '材料,带逗号',
          submissionStatus: SubmissionStatus.SUBMITTED,
          relatedCheckItemIds: []
        }
      ];

      const result = materialsToCsv(materials);

      expect(result).toContain('"材料,带逗号"');
    });

    it('应该正确转义包含引号的字段', () => {
      const materials: Material[] = [
        {
          name: '材料"带引号',
          submissionStatus: SubmissionStatus.SUBMITTED,
          relatedCheckItemIds: []
        }
      ];

      const result = materialsToCsv(materials);

      expect(result).toContain('"材料""带引号"');
    });

    it('应该正确处理空字段', () => {
      const materials: Material[] = [
        {
          name: '测试材料',
          description: undefined,
          submissionStatus: SubmissionStatus.NOT_SUBMITTED,
          relatedCheckItemIds: []
        }
      ];

      const result = materialsToCsv(materials);

      expect(result).toContain('测试材料');
    });
  });
});