/**
 * 材料管理命令模块
 * 提供科室材料的加载、查看、验证等管理功能
 */

import * as path from 'path';
import { Material, MaterialFile, SubmissionStatus } from '../../types';
import {
  loadMaterials,
  loadMaterialsFromJson,
  loadMaterialsFromCsv,
  validateMaterials
} from '../../loaders';
import {
  displayResult,
  displaySuccess,
  displayError,
  displayInfo,
  displayLine
} from '../ui';

/**
 * 材料数据
 */
interface MaterialData {
  materials: Material[];
  format: string;
  filePath: string;
}

/**
 * 材料管理命令类
 */
export class MaterialCommands {
  private materials: Material[] = [];
  private materialsPath: string = '';

  /**
   * 加载材料目录
   */
  load(materialsPath: string): void {
    try {
      this.materials = loadMaterials(materialsPath);
      this.materialsPath = materialsPath;
      displaySuccess(`材料加载成功: ${materialsPath}`);
      displayInfo(`共 ${this.materials.length} 份材料`);

      // 显示加载统计
      this.showLoadStats();
    } catch (error) {
      displayError('加载材料失败', error as Error);
      throw error;
    }
  }

  /**
   * 显示加载统计
   */
  private showLoadStats(): void {
    const submitted = this.materials.filter(m => m.submissionStatus === SubmissionStatus.SUBMITTED).length;
    const notSubmitted = this.materials.filter(m => m.submissionStatus === SubmissionStatus.NOT_SUBMITTED).length;
    const partial = this.materials.filter(m => m.submissionStatus === SubmissionStatus.PARTIAL).length;
    const expired = this.materials.filter(m => m.submissionStatus === SubmissionStatus.EXPIRED).length;

    displayLine();
    console.log('材料状态统计:');
    console.log(`  已提交: ${submitted}`);
    console.log(`  未提交: ${notSubmitted}`);
    console.log(`  部分提交: ${partial}`);
    console.log(`  已过期: ${expired}`);
    displayLine();
  }

  /**
   * 查看所有材料
   */
  list(verbose: boolean = false): void {
    if (this.materials.length === 0) {
      displayInfo('没有加载的材料');
      return;
    }

    if (verbose) {
      displayResult('材料列表（详细）', {
        total: this.materials.length,
        materials: this.materials.map(m => ({
          name: m.name,
          filepath: m.filepath || '(无文件)',
          submissionStatus: this.getStatusText(m.submissionStatus),
          defectSeverity: m.defectSeverity || '无',
          defectDescription: m.defectDescription || '无'
        }))
      });
    } else {
      displayResult('材料列表', {
        total: this.materials.length,
        materials: this.materials.map(m => ({
          name: m.name,
          submissionStatus: this.getStatusText(m.submissionStatus)
        }))
      });
    }
  }

  /**
   * 按状态查看材料
   */
  listByStatus(status: SubmissionStatus): void {
    const filtered = this.materials.filter(m => m.submissionStatus === status);
    if (filtered.length === 0) {
      displayInfo(`没有状态为 "${this.getStatusText(status)}" 的材料`);
      return;
    }

    displayResult(`状态为 "${this.getStatusText(status)}" 的材料`, {
      total: filtered.length,
      materials: filtered.map(m => ({
        name: m.name,
        filepath: m.filepath || '(无文件)'
      }))
    });
  }

  /**
   * 查看有缺陷的材料
   */
  listWithDefects(): void {
    const withDefects = this.materials.filter(m => m.defectDescription);
    if (withDefects.length === 0) {
      displayInfo('没有发现带缺陷的材料');
      return;
    }

    displayResult('带缺陷的材料', {
      total: withDefects.length,
      materials: withDefects.map(m => ({
        name: m.name,
        defectSeverity: m.defectSeverity,
        defectDescription: m.defectDescription
      }))
    });
  }

  /**
   * 查看单个材料详情
   */
  showDetail(materialName: string): void {
    const material = this.materials.find(m =>
      m.name.toLowerCase() === materialName.toLowerCase()
    );

    if (!material) {
      displayError(`未找到材料: ${materialName}`);
      return;
    }

    displayResult(`材料详情: ${material.name}`, {
      name: material.name,
      description: material.description || '无',
      filepath: material.filepath || '无',
      submissionStatus: this.getStatusText(material.submissionStatus),
      submittedAt: material.submittedAt ? new Date(material.submittedAt).toLocaleString('zh-CN') : '无',
      defectSeverity: material.defectSeverity || '无',
      defectDescription: material.defectDescription || '无',
      relatedCheckItems: material.relatedCheckItemIds
    });
  }

  /**
   * 验证材料完整性
   */
  validate(): void {
    if (this.materials.length === 0) {
      displayError('没有加载材料');
      return;
    }

    try {
      const result = validateMaterials(this.materials);
      if (result.valid) {
        displaySuccess('材料验证通过');
      } else {
        displayError('材料验证失败');
        console.log('\n问题列表:');
        result.errors.forEach((err, idx) => {
          console.log(`  ${idx + 1}. ${err}`);
        });
      }
    } catch (error) {
      displayError('材料验证出错', error as Error);
    }
  }

  /**
   * 获取材料统计信息
   */
  getStats(): void {
    if (this.materials.length === 0) {
      displayError('没有加载材料');
      return;
    }

    // 按提交状态统计
    const byStatus: Record<string, number> = {};
    for (const status of Object.values(SubmissionStatus)) {
      byStatus[this.getStatusText(status)] = this.materials.filter(
        m => m.submissionStatus === status
      ).length;
    }

    // 按严重程度统计缺陷
    const bySeverity: Record<string, number> = {};
    const defectMaterials = this.materials.filter(m => m.defectSeverity);
    for (const material of defectMaterials) {
      if (material.defectSeverity) {
        const key = this.getSeverityText(material.defectSeverity);
        bySeverity[key] = (bySeverity[key] || 0) + 1;
      }
    }

    // 有文件的材料数
    const withFiles = this.materials.filter(m => m.filepath).length;

    displayResult('材料统计', {
      total: this.materials.length,
      withFiles,
      withoutFiles: this.materials.length - withFiles,
      byStatus,
      defectCount: defectMaterials.length,
      byDefectSeverity: bySeverity
    });
  }

  /**
   * 导出材料列表到 CSV
   */
  exportToCsv(filePath: string): void {
    if (this.materials.length === 0) {
      displayError('没有加载材料');
      return;
    }

    try {
      const lines: string[] = [
        '材料名称,描述,文件路径,提交状态,缺陷严重程度,缺陷描述'
      ];

      for (const m of this.materials) {
        lines.push([
          this.escapeCsv(m.name),
          this.escapeCsv(m.description || ''),
          this.escapeCsv(m.filepath || ''),
          this.getStatusText(m.submissionStatus),
          this.escapeCsv(m.defectSeverity || ''),
          this.escapeCsv(m.defectDescription || '')
        ].join(','));
      }

      const fs = require('fs');
      fs.writeFileSync(filePath, '\uFEFF' + lines.join('\n'), 'utf-8');
      displaySuccess(`材料列表已导出: ${filePath}`);
    } catch (error) {
      displayError('导出失败', error as Error);
    }
  }

  /**
   * 获取当前材料列表
   */
  getMaterials(): Material[] {
    return this.materials;
  }

  /**
   * 获取状态文本
   */
  private getStatusText(status: SubmissionStatus): string {
    const statusMap: Record<SubmissionStatus, string> = {
      [SubmissionStatus.SUBMITTED]: '已提交',
      [SubmissionStatus.NOT_SUBMITTED]: '未提交',
      [SubmissionStatus.PARTIAL]: '部分提交',
      [SubmissionStatus.EXPIRED]: '已过期'
    };
    return statusMap[status] || status;
  }

  /**
   * 获取严重程度文本
   */
  private getSeverityText(severity: string): string {
    const severityMap: Record<string, string> = {
      critical: '严重',
      major: '主要',
      minor: '次要',
      warning: '警告'
    };
    return severityMap[severity] || severity;
  }

  /**
   * CSV 字段转义
   */
  private escapeCsv(field: string): string {
    if (!field) return '';
    if (field.includes(',') || field.includes('"') || field.includes('\n')) {
      return `"${field.replace(/"/g, '""')}"`;
    }
    return field;
  }
}
