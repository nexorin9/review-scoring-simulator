/**
 * CLI 主入口模块
 * 评审现场模拟评分系统的命令行交互界面
 */

import * as path from 'path';
import * as fs from 'fs';
import { ClauseLibrary } from '../core/ClauseLibrary';
import { loadMaterials } from '../loaders';
import { Material, SubmissionStatus } from '../types';
import {
  ClauseCommands
} from './commands/ClauseCommands';
import {
  MaterialCommands
} from './commands/MaterialCommands';
import {
  ScoreCommands,
  EvaluationConfig
} from './commands/ScoreCommands';
import {
  ReportCommands
} from './commands/ReportCommands';
import {
  displayMenu,
  displaySubMenu,
  displayTitle,
  displaySuccess,
  displayError,
  displayInfo,
  displayLine,
  createInterface,
  askQuestion,
  askConfirm
} from './ui';

/**
 * CLI 应用类
 */
export class ReviewScoringCLI {
  private clauseCommands: ClauseCommands;
  private materialCommands: MaterialCommands;
  private scoreCommands: ScoreCommands;
  private reportCommands: ReportCommands;
  private defaultClauseLibraryPath: string = '';
  private defaultMaterialsPath: string = '';
  private defaultOutputPath: string = '';

  constructor() {
    this.clauseCommands = new ClauseCommands();
    this.materialCommands = new MaterialCommands();
    this.scoreCommands = new ScoreCommands();
    this.reportCommands = new ReportCommands();
  }

  /**
   * 初始化 CLI
   */
  initialize(
    clauseLibraryPath?: string,
    materialsPath?: string,
    outputPath?: string
  ): void {
    this.defaultClauseLibraryPath = clauseLibraryPath || '';
    this.defaultMaterialsPath = materialsPath || '';
    this.defaultOutputPath = outputPath || path.join(process.cwd(), 'output');

    displayTitle('等级评审现场模拟评分系统');
    displayInfo('版本: 1.0.0');
    displayInfo('帮助: 输入 help 查看命令列表\n');
  }

  /**
   * 启动交互式菜单
   */
  async start(): Promise<void> {
    const rl = createInterface();

    try {
      // 主循环
      while (true) {
        const choice = await this.showMainMenu(rl);
        if (choice === 'q') {
          console.log('\n感谢使用，再见！\n');
          break;
        }
        await this.handleMainChoice(choice, rl);
      }
    } finally {
      rl.close();
    }
  }

  /**
   * 显示主菜单
   */
  private async showMainMenu(rl: any): Promise<string> {
    displayMenu('评审评分系统 - 主菜单', [
      { key: '1', label: '加载条款库', description: '从 JSON 文件加载评审条款库' },
      { key: '2', label: '加载材料目录', description: '从 CSV/JSON 文件加载科室材料' },
      { key: '3', label: '执行评估', description: '对材料进行完整性评分' },
      { key: '4', label: '查看评估结果', description: '查看评分、缺陷、整改清单' },
      { key: '5', label: '生成报告', description: '生成 HTML/CSV/Markdown 报告' },
      { key: '6', label: '条款管理', description: '查看、添加、修改条款' },
      { key: '7', label: '材料管理', description: '查看、验证材料' },
      { key: 'h', label: '帮助', description: '显示帮助信息' },
      { key: 'q', label: '退出', description: '退出程序' }
    ]);

    return await askQuestion('\n请选择操作: ', rl);
  }

  /**
   * 处理主菜单选择
   */
  private async handleMainChoice(choice: string, rl: any): Promise<void> {
    switch (choice.toLowerCase()) {
      case '1':
        await this.handleLoadClauseLibrary(rl);
        break;
      case '2':
        await this.handleLoadMaterials(rl);
        break;
      case '3':
        await this.handleEvaluate(rl);
        break;
      case '4':
        await this.handleViewResults(rl);
        break;
      case '5':
        await this.handleGenerateReport(rl);
        break;
      case '6':
        await this.handleClauseManagement(rl);
        break;
      case '7':
        await this.handleMaterialManagement(rl);
        break;
      case 'h':
      case 'help':
        this.showHelp();
        break;
      case 'q':
      case 'quit':
      case 'exit':
        break;
      default:
        displayError('无效的选择，请重新输入');
    }
  }

  /**
   * 加载条款库
   */
  private async handleLoadClauseLibrary(rl: any): Promise<void> {
    const filePath = await askQuestion(
      `条款库路径 (默认: ${this.defaultClauseLibraryPath || '请输入'}): `,
      rl
    );

    const targetPath = filePath || this.defaultClauseLibraryPath;
    if (!targetPath) {
      displayError('请提供条款库路径');
      return;
    }

    try {
      this.clauseCommands.load(targetPath);
    } catch (error) {
      displayError('加载条款库失败', error as Error);
    }
  }

  /**
   * 加载材料目录
   */
  private async handleLoadMaterials(rl: any): Promise<void> {
    const filePath = await askQuestion(
      `材料路径 (默认: ${this.defaultMaterialsPath || '请输入'}): `,
      rl
    );

    const targetPath = filePath || this.defaultMaterialsPath;
    if (!targetPath) {
      displayError('请提供材料路径');
      return;
    }

    try {
      this.materialCommands.load(targetPath);
    } catch (error) {
      displayError('加载材料失败', error as Error);
    }
  }

  /**
   * 执行评估
   */
  private async handleEvaluate(rl: any): Promise<void> {
    const clauseLibrary = this.clauseCommands.getLibrary();
    if (!clauseLibrary) {
      displayError('请先加载条款库 (选项 1)');
      return;
    }

    const materials = this.materialCommands.getMaterials();
    if (materials.length === 0) {
      displayError('请先加载材料目录 (选项 2)');
      return;
    }

    const config: EvaluationConfig = {
      clauseLibrary,
      materials
    };

    try {
      const { scoreResult, defectReport } = await this.scoreCommands.evaluate(config);
      this.reportCommands.printSummary(scoreResult, defectReport);
    } catch (error) {
      displayError('评估执行失败', error as Error);
    }
  }

  /**
   * 查看评估结果
   */
  private async handleViewResults(rl: any): Promise<void> {
    const lastResult = this.scoreCommands.getLastResult();
    if (!lastResult) {
      displayError('没有可用的评估结果，请先执行评估 (选项 3)');
      return;
    }

    displaySubMenu('查看评估结果');
    console.log('  1. 查看评估摘要');
    console.log('  2. 查看条款评分列表');
    console.log('  3. 查看缺陷详情');
    console.log('  4. 查看整改优先级清单');
    console.log('  5. 查看高风险条款');

    const choice = await askQuestion('\n请选择: ', rl);

    switch (choice) {
      case '1':
        this.scoreCommands.showSummary();
        break;
      case '2':
        this.scoreCommands.showClauseScores();
        break;
      case '3':
        this.scoreCommands.showDefectDetails();
        break;
      case '4':
        this.scoreCommands.generateRemediationList();
        break;
      case '5':
        const thresholdStr = await askQuestion('失分概率阈值 (默认 0.5): ', rl);
        const threshold = parseFloat(thresholdStr) || 0.5;
        this.scoreCommands.showHighRiskClauses(threshold);
        break;
      default:
        displayError('无效选择');
    }
  }

  /**
   * 生成报告
   */
  private async handleGenerateReport(rl: any): Promise<void> {
    const scoreResult = this.scoreCommands.getLastResult();
    const defectReport = this.scoreCommands.getLastDefectReport();

    if (!scoreResult || !defectReport) {
      displayError('没有可用的评估结果，请先执行评估 (选项 3)');
      return;
    }

    displaySubMenu('生成报告');
    console.log('  1. 生成 HTML 报告');
    console.log('  2. 导出评分结果 (CSV)');
    console.log('  3. 导出评分结果 (JSON)');
    console.log('  4. 导出缺陷报告 (CSV)');
    console.log('  5. 导出整改清单 (CSV)');
    console.log('  6. 导出整改清单 (Markdown)');

    const choice = await askQuestion('\n请选择: ', rl);
    const outputDir = this.defaultOutputPath || path.join(process.cwd(), 'output');

    // 确保输出目录存在
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    try {
      switch (choice) {
        case '1':
          const htmlPath = path.join(outputDir, `report_${Date.now()}.html`);
          await this.reportCommands.generateHtmlReport(scoreResult, defectReport, htmlPath);
          break;
        case '2':
          const csvPath = path.join(outputDir, `scores_${Date.now()}.csv`);
          this.reportCommands.exportScoreToCsv(scoreResult, csvPath);
          break;
        case '3':
          const jsonPath = path.join(outputDir, `scores_${Date.now()}.json`);
          this.reportCommands.exportScoreToJson(scoreResult, jsonPath);
          break;
        case '4':
          const defectCsvPath = path.join(outputDir, `defects_${Date.now()}.csv`);
          this.reportCommands.exportDefectsToCsv(defectReport, defectCsvPath);
          break;
        case '5':
          const remediationCsvPath = path.join(outputDir, `remediation_${Date.now()}.csv`);
          this.reportCommands.exportRemediationList(scoreResult, remediationCsvPath, 'csv');
          break;
        case '6':
          const remediationMdPath = path.join(outputDir, `remediation_${Date.now()}.md`);
          this.reportCommands.exportRemediationList(scoreResult, remediationMdPath, 'markdown');
          break;
        default:
          displayError('无效选择');
      }
    } catch (error) {
      displayError('生成报告失败', error as Error);
    }
  }

  /**
   * 条款管理
   */
  private async handleClauseManagement(rl: any): Promise<void> {
    const library = this.clauseCommands.getLibrary();
    if (!library) {
      displayError('请先加载条款库 (选项 1)');
      return;
    }

    displaySubMenu('条款管理');
    console.log('  1. 查看所有条款');
    console.log('  2. 按类别查看');
    console.log('  3. 查看条款详情');
    console.log('  4. 查看所有类别');
    console.log('  5. 搜索条款');
    console.log('  6. 验证条款库');
    console.log('  7. 查看统计信息');
    console.log('  8. 保存条款库');

    const choice = await askQuestion('\n请选择: ', rl);

    switch (choice) {
      case '1':
        this.clauseCommands.listAll();
        break;
      case '2':
        const category = await askQuestion('请输入类别名称: ', rl);
        this.clauseCommands.listByCategory(category);
        break;
      case '3':
        const clauseId = await askQuestion('请输入条款编号: ', rl);
        this.clauseCommands.showDetail(clauseId);
        break;
      case '4':
        this.clauseCommands.listCategories();
        break;
      case '5':
        const keyword = await askQuestion('请输入搜索关键词: ', rl);
        this.clauseCommands.search(keyword);
        break;
      case '6':
        this.clauseCommands.validate();
        break;
      case '7':
        this.clauseCommands.getStats();
        break;
      case '8':
        const savePath = await askQuestion('保存路径 (直接回车使用原路径): ', rl);
        this.clauseCommands.save(savePath || undefined);
        break;
      default:
        displayError('无效选择');
    }
  }

  /**
   * 材料管理
   */
  private async handleMaterialManagement(rl: any): Promise<void> {
    const materials = this.materialCommands.getMaterials();
    if (materials.length === 0) {
      displayError('请先加载材料目录 (选项 2)');
      return;
    }

    displaySubMenu('材料管理');
    console.log('  1. 查看所有材料');
    console.log('  2. 查看详细列表');
    console.log('  3. 按状态查看');
    console.log('  4. 查看有缺陷的材料');
    console.log('  5. 查看材料详情');
    console.log('  6. 验证材料');
    console.log('  7. 查看统计信息');
    console.log('  8. 导出材料列表');

    const choice = await askQuestion('\n请选择: ', rl);

    switch (choice) {
      case '1':
        this.materialCommands.list(false);
        break;
      case '2':
        this.materialCommands.list(true);
        break;
      case '3':
        console.log('状态选项: submitted, not_submitted, partial, expired');
        const statusStr = await askQuestion('请输入状态: ', rl);
        const status = SubmissionStatus[statusStr as keyof typeof SubmissionStatus];
        if (status) {
          this.materialCommands.listByStatus(status);
        } else {
          displayError('无效状态');
        }
        break;
      case '4':
        this.materialCommands.listWithDefects();
        break;
      case '5':
        const name = await askQuestion('请输入材料名称: ', rl);
        this.materialCommands.showDetail(name);
        break;
      case '6':
        this.materialCommands.validate();
        break;
      case '7':
        this.materialCommands.getStats();
        break;
      case '8':
        const exportPath = await askQuestion('导出路径: ', rl);
        this.materialCommands.exportToCsv(exportPath);
        break;
      default:
        displayError('无效选择');
    }
  }

  /**
   * 显示帮助信息
   */
  private showHelp(): void {
    displayTitle('帮助信息');
    console.log(`
  使用说明:
    1. 首先加载条款库 (选项 1)
    2. 然后加载材料目录 (选项 2)
    3. 执行评估 (选项 3)
    4. 查看评估结果 (选项 4)
    5. 生成报告 (选项 5)

  文件路径:
    - 条款库: JSON 格式，包含评审条款定义
    - 材料目录: CSV 或 JSON 格式，包含科室材料信息

  输出:
    - 默认输出目录: ${this.defaultOutputPath || process.cwd()}
    - 报告格式: HTML, CSV, JSON, Markdown

  快捷键:
    q - 退出程序
    h - 显示帮助
    `);
    displayLine();
  }
}

/**
 * 主函数
 */
export async function main(): Promise<void> {
  const args = process.argv.slice(2);

  const cli = new ReviewScoringCLI();
  cli.initialize();
  await cli.start();
}

// 如果是直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

export default ReviewScoringCLI;
