/**
 * 材料完整性检测规则引擎 - 单元测试
 */

import {
  checkFileExists,
  checkTimeConsistency,
  checkContentConsistency,
  detectDefects,
  generateDefectReport,
  IntegrityCheckOptions
} from '../../src/engine/IntegrityDetector';
import {
  Material,
  SubmissionStatus,
  DefectSeverity,
  DefectReport,
  Clause,
  ClauseStatus
} from '../../src/types';

describe('IntegrityDetector', () => {
  describe('checkFileExists()', () => {
    it('应返回所有材料存在的检测结果', () => {
      const materials: Material[] = [
        {
          name: '材料A',
          filepath: __filename, // 当前测试文件存在
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED
        },
        {
          name: '材料B',
          filepath: __filename,
          relatedCheckItemIds: ['check-2'],
          submissionStatus: SubmissionStatus.SUBMITTED
        }
      ];

      const result = checkFileExists(materials);

      expect(result.total).toBe(2);
      expect(result.exists).toBe(2);
      expect(result.missing).toBe(0);
      expect(result.missingMaterials).toHaveLength(0);
    });

    it('应检测出缺失的材料', () => {
      const materials: Material[] = [
        {
          name: '存在材料',
          filepath: __filename,
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED
        },
        {
          name: '缺失材料',
          filepath: '/path/to/nonexistent/file.json',
          relatedCheckItemIds: ['check-2'],
          submissionStatus: SubmissionStatus.NOT_SUBMITTED
        }
      ];

      const result = checkFileExists(materials);

      expect(result.total).toBe(2);
      expect(result.exists).toBe(1);
      expect(result.missing).toBe(1);
      expect(result.missingMaterials).toHaveLength(1);
      expect(result.missingMaterials[0].name).toBe('缺失材料');
    });

    it('应处理无文件路径的材料', () => {
      const materials: Material[] = [
        {
          name: '无路径材料',
          filepath: undefined,
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.NOT_SUBMITTED
        }
      ];

      const result = checkFileExists(materials);

      expect(result.total).toBe(1);
      expect(result.exists).toBe(0);
      expect(result.missing).toBe(1);
      expect(result.missingMaterials[0].name).toBe('无路径材料');
    });

    it('应支持基础目录的相对路径解析', () => {
      const materials: Material[] = [
        {
          name: '相对路径材料',
          filepath: 'package.json', // 相对于项目根目录
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED
        }
      ];

      const result = checkFileExists(materials, process.cwd());

      expect(result.total).toBe(1);
      expect(result.exists).toBe(1);
      expect(result.missing).toBe(0);
    });

    it('应处理空材料数组', () => {
      const result = checkFileExists([]);

      expect(result.total).toBe(0);
      expect(result.exists).toBe(0);
      expect(result.missing).toBe(0);
      expect(result.missingMaterials).toHaveLength(0);
    });
  });

  describe('checkTimeConsistency()', () => {
    const reviewDate = new Date('2024-06-15T10:00:00Z');

    it('应通过正常的时间一致性检测', () => {
      const materials: Material[] = [
        {
          name: '正常材料',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          submittedAt: new Date('2024-06-10T08:00:00Z'),
          file: {
            filename: 'doc.pdf',
            filepath: '/path/to/doc.pdf',
            submittedAt: new Date('2024-06-10T08:00:00Z'),
            modifiedAt: new Date('2024-06-10T07:00:00Z')
          }
        }
      ];

      const result = checkTimeConsistency(materials, reviewDate);

      expect(result.total).toBe(1);
      expect(result.passed).toBe(1);
      expect(result.issues).toBe(0);
      expect(result.timeInconsistencies).toHaveLength(0);
    });

    it('应检测未来日期', () => {
      const materials: Material[] = [
        {
          name: '未来日期材料',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          submittedAt: new Date('2025-01-01T00:00:00Z') // 晚于评审日期
        }
      ];

      const result = checkTimeConsistency(materials, reviewDate);

      expect(result.issues).toBe(1);
      expect(result.timeInconsistencies).toHaveLength(1);
      expect(result.timeInconsistencies[0].type).toBe('future_date');
      expect(result.timeInconsistencies[0].materialName).toBe('未来日期材料');
    });

    it('应检测时间倒置（提交时间早于修改时间）', () => {
      const materials: Material[] = [
        {
          name: '时间倒置材料',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          submittedAt: new Date('2024-06-10T07:00:00Z'), // 早于修改时间
          file: {
            filename: 'doc.pdf',
            filepath: '/path/to/doc.pdf',
            submittedAt: new Date('2024-06-10T07:00:00Z'),
            modifiedAt: new Date('2024-06-10T08:00:00Z')
          }
        }
      ];

      const result = checkTimeConsistency(materials, reviewDate);

      expect(result.issues).toBe(1);
      expect(result.timeInconsistencies).toHaveLength(1);
      expect(result.timeInconsistencies[0].type).toBe('time_inversion');
    });

    it('应检测缺失日期（已提交但无提交时间）', () => {
      const materials: Material[] = [
        {
          name: '缺失日期材料',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          submittedAt: undefined
        }
      ];

      const result = checkTimeConsistency(materials, reviewDate);

      expect(result.issues).toBe(1);
      expect(result.timeInconsistencies).toHaveLength(1);
      expect(result.timeInconsistencies[0].type).toBe('missing_date');
    });

    it('应处理空材料数组', () => {
      const result = checkTimeConsistency([], reviewDate);

      expect(result.total).toBe(0);
      expect(result.passed).toBe(0);
      expect(result.issues).toBe(0);
    });

    it('应使用当前日期作为默认评审日期', () => {
      const materials: Material[] = [
        {
          name: '测试材料',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.NOT_SUBMITTED
        }
      ];

      // 不传入reviewDate，应该使用当前日期
      const result = checkTimeConsistency(materials);
      expect(result.total).toBe(1);
      // 因为没有时间信息，应该不报错
      expect(result.issues).toBe(0);
    });
  });

  describe('checkContentConsistency()', () => {
    it('应通过正常的内容一致性检测', () => {
      const materials: Material[] = [
        {
          name: '材料A',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          filepath: '/path/to/file.pdf',
          defectDescription: '轻微格式问题',
          defectSeverity: DefectSeverity.MINOR
        }
      ];

      const result = checkContentConsistency(materials);

      expect(result.total).toBe(1);
      expect(result.passed).toBe(1);
      expect(result.issues).toBe(0);
    });

    it('应检测重名但状态矛盾的材料', () => {
      const materials: Material[] = [
        {
          name: '材料A',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED
        },
        {
          name: '材料A',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.NOT_SUBMITTED
        }
      ];

      const result = checkContentConsistency(materials);

      expect(result.issues).toBeGreaterThan(0);
      const mismatch = result.contentInconsistencies.find(
        c => c.type === 'data_mismatch'
      );
      expect(mismatch).toBeDefined();
    });

    it('应检测重名但缺陷严重程度矛盾的材料', () => {
      const materials: Material[] = [
        {
          name: '材料B',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          defectSeverity: DefectSeverity.CRITICAL
        },
        {
          name: '材料B',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          defectSeverity: DefectSeverity.MINOR
        }
      ];

      const result = checkContentConsistency(materials);

      expect(result.issues).toBeGreaterThan(0);
      const conflict = result.contentInconsistencies.find(
        c => c.type === 'value_conflict'
      );
      expect(conflict).toBeDefined();
    });

    it('应检测已提交但无文件路径的材料', () => {
      const materials: Material[] = [
        {
          name: '缺失路径材料',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          filepath: undefined
        }
      ];

      const result = checkContentConsistency(materials);

      expect(result.issues).toBeGreaterThan(0);
      const missingField = result.contentInconsistencies.find(
        c => c.type === 'missing_field' && c.conflictingData?.field === 'filepath'
      );
      expect(missingField).toBeDefined();
    });

    it('应检测有缺陷描述但无严重程度的材料', () => {
      const materials: Material[] = [
        {
          name: '缺少严重程度',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          defectDescription: '存在问题但未指定严重程度',
          defectSeverity: undefined
        }
      ];

      const result = checkContentConsistency(materials);

      expect(result.issues).toBeGreaterThan(0);
      const missingSeverity = result.contentInconsistencies.find(
        c => c.type === 'missing_field' && c.conflictingData?.field === 'defectSeverity'
      );
      expect(missingSeverity).toBeDefined();
    });

    it('应处理空材料数组', () => {
      const result = checkContentConsistency([]);

      expect(result.total).toBe(0);
      expect(result.passed).toBe(0);
      expect(result.issues).toBe(0);
    });
  });

  describe('detectDefects()', () => {
    const reviewDate = new Date('2024-06-15T10:00:00Z');

    it('应汇总所有类型的缺陷检测结果', () => {
      const materials: Material[] = [
        {
          name: '缺失文件',
          filepath: '/nonexistent/file.pdf',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.NOT_SUBMITTED
        },
        {
          name: '未来日期',
          filepath: __filename,
          relatedCheckItemIds: ['check-2'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          submittedAt: new Date('2025-01-01T00:00:00Z')
        },
        {
          name: '正常材料',
          filepath: __filename,
          relatedCheckItemIds: ['check-3'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          submittedAt: new Date('2024-06-10T08:00:00Z'),
          file: {
            filename: 'test.ts',
            filepath: __filename,
            submittedAt: new Date('2024-06-10T09:00:00Z'),
            modifiedAt: new Date('2024-06-10T08:00:00Z')
          }
        }
      ];

      const result = detectDefects(materials, [], {
        reviewDate,
        checkFileExists: true,
        checkTimeConsistency: true,
        checkContentConsistency: true
      });

      expect(result.details.fileCheck.missing).toBe(1);
      expect(result.details.timeCheck.issues).toBe(1);
      expect(result.defects.length).toBeGreaterThan(0);
      expect(result.passed).toBe(false);
    });

    it('应在无缺陷时返回passed为true', () => {
      const materials: Material[] = [
        {
          name: '完全正常',
          filepath: __filename,
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          submittedAt: new Date('2024-06-10T08:00:00Z'),
          file: {
            filename: 'test.ts',
            filepath: __filename,
            submittedAt: new Date('2024-06-10T08:00:00Z'),
            modifiedAt: new Date('2024-06-10T07:00:00Z')
          }
        }
      ];

      const result = detectDefects(materials, [], { reviewDate });

      expect(result.passed).toBe(true);
      expect(result.defects).toHaveLength(0);
    });

    it('应支持禁用特定检测类型', () => {
      const materials: Material[] = [
        {
          name: '未来日期',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          submittedAt: new Date('2025-01-01T00:00:00Z')
        }
      ];

      const result = detectDefects(materials, [], {
        reviewDate,
        checkFileExists: false,
        checkTimeConsistency: false,
        checkContentConsistency: false
      });

      expect(result.defects).toHaveLength(0);
      expect(result.passed).toBe(true);
    });

    it('应正确设置缺陷严重程度', () => {
      const materials: Material[] = [
        {
          name: '缺失文件',
          filepath: '/nonexistent/file.pdf',
          relatedCheckItemIds: ['check-1'],
          submissionStatus: SubmissionStatus.NOT_SUBMITTED
        },
        {
          name: '未来日期',
          relatedCheckItemIds: ['check-2'],
          submissionStatus: SubmissionStatus.SUBMITTED,
          submittedAt: new Date('2025-01-01T00:00:00Z')
        }
      ];

      const result = detectDefects(materials, [], { reviewDate });

      const missingDefect = result.defects.find(d => d.type === 'missing');
      expect(missingDefect?.severity).toBe(DefectSeverity.CRITICAL);

      const timeDefect = result.defects.find(d => d.type === 'time_inconsistency');
      expect(timeDefect?.severity).toBe(DefectSeverity.MAJOR);
    });

    it('应支持条款库关联', () => {
      const materials: Material[] = [
        {
          name: '缺失文件',
          filepath: '/nonexistent/file.pdf',
          relatedCheckItemIds: ['sub-1'],
          submissionStatus: SubmissionStatus.NOT_SUBMITTED
        }
      ];

      const clauses: Clause[] = [
        {
          id: 'clause-1',
          name: '测试条款',
          checkMethod: '文件检查',
          category: '测试',
          weight: {
            base: 0.5,
            historicalLossRate: 0.2,
            urgency: 3
          },
          subClauses: [
            {
              id: 'sub-1',
              name: '子条款1',
              checkMethod: '检查',
              weight: 1,
              expectedMaterials: ['缺失文件'],
              checkPoints: ['检查点1']
            }
          ],
          status: ClauseStatus.PASS
        }
      ];

      const result = detectDefects(materials, clauses, {
        reviewDate,
        checkFileExists: true
      });

      // 缺陷应该关联到条款
      expect(result.defects.length).toBeGreaterThan(0);
    });
  });

  describe('generateDefectReport()', () => {
    it('应生成正确的缺陷报告', () => {
      const checkResult = {
        passed: false,
        defects: [
          {
            id: 'defect-1',
            checkItemId: 'check-1',
            clauseId: 'clause-1',
            description: '严重缺陷',
            type: 'missing' as const,
            severity: DefectSeverity.CRITICAL,
            detectedAt: new Date(),
            remediationSuggestion: '补充材料'
          },
          {
            id: 'defect-2',
            checkItemId: 'check-2',
            clauseId: 'clause-1',
            description: '主要缺陷',
            type: 'time_inconsistency' as const,
            severity: DefectSeverity.MAJOR,
            detectedAt: new Date(),
            remediationSuggestion: '修正时间'
          },
          {
            id: 'defect-3',
            checkItemId: 'check-3',
            clauseId: 'clause-2',
            description: '次要缺陷',
            type: 'content_inconsistency' as const,
            severity: DefectSeverity.MINOR,
            detectedAt: new Date(),
            remediationSuggestion: '核实内容'
          },
          {
            id: 'defect-4',
            checkItemId: 'check-4',
            clauseId: 'clause-2',
            description: '警告',
            type: 'content_inconsistency' as const,
            severity: DefectSeverity.WARNING,
            detectedAt: new Date(),
            remediationSuggestion: '注意'
          }
        ],
        details: {
          fileCheck: { total: 5, exists: 4, missing: 1, missingMaterials: [] },
          timeCheck: { total: 5, passed: 4, issues: 1, timeInconsistencies: [] },
          contentCheck: { total: 5, passed: 3, issues: 2, contentInconsistencies: [] }
        }
      };

      const report = generateDefectReport(checkResult);

      expect(report.totalCount).toBe(4);
      expect(report.criticalCount).toBe(1);
      expect(report.majorCount).toBe(1);
      expect(report.minorCount).toBe(1);
      expect(report.defectDegree).toBeGreaterThan(0);
      expect(report.generatedAt).toBeDefined();
    });

    it('应按严重程度排序缺陷', () => {
      const checkResult = {
        passed: false,
        defects: [
          {
            id: 'defect-minor',
            checkItemId: '',
            clauseId: '',
            description: '次要',
            type: 'content_inconsistency' as const,
            severity: DefectSeverity.MINOR,
            detectedAt: new Date()
          },
          {
            id: 'defect-critical',
            checkItemId: '',
            clauseId: '',
            description: '严重',
            type: 'missing' as const,
            severity: DefectSeverity.CRITICAL,
            detectedAt: new Date()
          }
        ],
        details: {
          fileCheck: { total: 2, exists: 1, missing: 1, missingMaterials: [] },
          timeCheck: { total: 2, passed: 2, issues: 0, timeInconsistencies: [] },
          contentCheck: { total: 2, passed: 1, issues: 1, contentInconsistencies: [] }
        }
      };

      const report = generateDefectReport(checkResult);

      expect(report.defects[0].severity).toBe(DefectSeverity.CRITICAL);
      expect(report.defects[1].severity).toBe(DefectSeverity.MINOR);
    });

    it('应处理空缺陷列表', () => {
      const checkResult = {
        passed: true,
        defects: [],
        details: {
          fileCheck: { total: 5, exists: 5, missing: 0, missingMaterials: [] },
          timeCheck: { total: 5, passed: 5, issues: 0, timeInconsistencies: [] },
          contentCheck: { total: 5, passed: 5, issues: 0, contentInconsistencies: [] }
        }
      };

      const report = generateDefectReport(checkResult);

      expect(report.totalCount).toBe(0);
      expect(report.criticalCount).toBe(0);
      expect(report.majorCount).toBe(0);
      expect(report.minorCount).toBe(0);
      expect(report.defectDegree).toBe(0);
    });

    it('应正确计算缺陷度', () => {
      const checkResult = {
        passed: false,
        defects: [
          {
            id: 'd1',
            checkItemId: '',
            clauseId: '',
            description: 'd1',
            type: 'missing' as const,
            severity: DefectSeverity.CRITICAL,
            detectedAt: new Date()
          }
        ],
        details: {
          fileCheck: { total: 10, exists: 9, missing: 1, missingMaterials: [] },
          timeCheck: { total: 10, passed: 10, issues: 0, timeInconsistencies: [] },
          contentCheck: { total: 10, passed: 10, issues: 0, contentInconsistencies: [] }
        }
      };

      const materials: Material[] = [];
      for (let i = 0; i < 10; i++) {
        materials.push({ name: `m${i+1}`, relatedCheckItemIds: [], submissionStatus: SubmissionStatus.SUBMITTED });
      }
      const report = generateDefectReport(checkResult, materials);

      // 1个缺陷 / 10个材料 = 0.1
      expect(report.defectDegree).toBe(0.1);
    });
  });
});
