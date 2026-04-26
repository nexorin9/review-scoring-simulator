/**
 * CLI Runner - 命令行参数解析与执行
 * 提供非交互式 CLI 命令支持
 */

import * as path from 'path';
import * as fs from 'fs';
import { ClauseLibrary, loadClauseLibrary } from '../core/ClauseLibrary';
import { loadMaterials } from '../loaders';
import { ScoreCommands, EvaluationConfig } from './commands/ScoreCommands';
import { ReportCommands } from './commands/ReportCommands';
import {
  displayTitle,
  displaySuccess,
  displayError,
  displayInfo,
  displayLine
} from './ui';

export const VERSION = '1.0.0';

// CLI 运行器实例
let cliRunner: CliRunner | null = null;

/**
 * CLI 运行器类
 */
class CliRunner {
  private scoreCommands: ScoreCommands;
  private reportCommands: ReportCommands;

  constructor() {
    this.scoreCommands = new ScoreCommands();
    this.reportCommands = new ReportCommands();
  }

  /**
   * 执行评估
   */
  async evaluate(clauseLibraryPath: string, materialsPath: string, outputPath?: string): Promise<number> {
    const absClausePath = path.resolve(clauseLibraryPath);
    const absMaterialsPath = path.resolve(materialsPath);
    const absOutputPath = outputPath
      ? path.resolve(outputPath)
      : path.join(process.cwd(), 'output');

    displayTitle('执行材料评估');
    displayInfo(`条款库: ${absClausePath}`);
    displayInfo(`材料目录: ${absMaterialsPath}`);
    displayLine();

    if (!fs.existsSync(absOutputPath)) {
      fs.mkdirSync(absOutputPath, { recursive: true });
    }

    try {
      displayInfo('加载条款库...');
      const clauseLibrary = loadClauseLibrary(absClausePath);
      displaySuccess('条款库加载完成');

      displayInfo('加载材料目录...');
      const materials = loadMaterials(absMaterialsPath);
      displaySuccess(`材料加载完成 (共 ${materials.length} 项)`);

      displayInfo('开始评估...');
      const config: EvaluationConfig = {
        clauseLibrary,
        materials
      };

      const { scoreResult, defectReport } = await this.scoreCommands.evaluate(config);
      this.scoreCommands.showSummary();

      const timestamp = Date.now();
      const htmlPath = path.join(absOutputPath, `report_${timestamp}.html`);
      await this.reportCommands.generateHtmlReport(scoreResult, defectReport, htmlPath);
      displaySuccess(`HTML 报告已生成: ${htmlPath}`);

      const csvPath = path.join(absOutputPath, `remediation_${timestamp}.csv`);
      this.reportCommands.exportRemediationList(scoreResult, csvPath, 'csv');
      displaySuccess(`整改清单 CSV 已导出: ${csvPath}`);

      return 0;
    } catch (error) {
      displayError('评估执行失败', error as Error);
      return 1;
    }
  }
}

/**
 * 获取 CLI 运行器实例
 */
export function getCliRunner(): CliRunner {
  if (!cliRunner) {
    cliRunner = new CliRunner();
  }
  return cliRunner;
}

/**
 * CLI 参数接口
 */
export interface CliArgs {
  command?: string;
  clauseLibrary?: string;
  materials?: string;
  output?: string;
  format?: 'html' | 'csv' | 'json' | 'markdown';
  sortBy?: 'loss_probability' | 'weight' | 'urgency';
  help?: boolean;
  version?: boolean;
}

/**
 * 解析命令行参数
 */
export function parseArgs(args: string[]): CliArgs {
  const result: CliArgs = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    // 处理 --version 和 --help (全局选项)
    if (arg === '--version') {
      result.version = true;
      continue;
    } else if (arg === '--help' || arg === '-h') {
      result.help = true;
      continue;
    }

    // 命令
    if (arg === 'evaluate' || arg === 'eval' || arg === 'e') {
      result.command = 'evaluate';
    } else if (arg === 'report' || arg === 'r') {
      result.command = 'report';
    } else if (arg === 'export' || arg === 'export-csv') {
      result.command = 'export';
    } else if (arg === 'help' || arg === 'h') {
      result.help = true;
    } else if (arg === 'version' || arg === 'v') {
      result.version = true;
    }
    // 选项
    else if (arg === '--clause-library' || arg === '-c') {
      result.clauseLibrary = args[++i];
    } else if (arg === '--materials' || arg === '-m') {
      result.materials = args[++i];
    } else if (arg === '--output' || arg === '-o') {
      result.output = args[++i];
    } else if (arg === '--format' || arg === '-f') {
      const format = args[++i]?.toLowerCase();
      if (format === 'html' || format === 'csv' || format === 'json' || format === 'markdown') {
        result.format = format;
      }
    } else if (arg === '--sort' || arg === '-s') {
      const sort = args[++i]?.toLowerCase();
      if (sort === 'probability' || sort === 'loss_probability') {
        result.sortBy = 'loss_probability';
      } else if (sort === 'weight' || sort === 'w') {
        result.sortBy = 'weight';
      } else if (sort === 'urgency' || sort === 'u') {
        result.sortBy = 'urgency';
      }
    }
  }

  return result;
}

/**
 * 显示帮助信息
 */
function showHelp(): void {
  console.log(`
评审现场模拟评分系统 v${VERSION}
用法: review-scoring <命令> [选项]

命令:
  evaluate, eval, e    执行材料评估
  report, r            生成评估报告
  export, export-csv  导出整改清单
  help, h              显示帮助
  version, v           显示版本

评估命令选项:
  -c, --clause-library <path>   条款库 JSON 文件路径 (必需)
  -m, --materials <path>         材料目录 CSV/JSON 文件路径 (必需)
  -o, --output <path>           输出目录 (默认: ./output)
  -s, --sort <method>           排序方式: probability, weight, urgency (默认: probability)

报告命令选项:
  -o, --output <path>           输出文件路径 (必需)
  -f, --format <type>           报告格式: html, csv, json, markdown (默认: html)

示例:
  # 执行评估
  review-scoring evaluate -c data/clause-library.json -m data/materials.csv

  # 生成 HTML 报告
  review-scoring report -o output/report.html -f html

  # 导出 CSV 整改清单
  review-scoring export -o output/remediation.csv -f csv

  # 显示帮助
  review-scoring help
`);
}

/**
 * 执行评估命令
 */
async function executeEvaluate(args: CliArgs): Promise<number> {
  if (!args.clauseLibrary) {
    displayError('缺少必需参数: --clause-library (-c)');
    console.log('用法: review-scoring evaluate -c <条款库路径> -m <材料路径>');
    return 1;
  }

  if (!args.materials) {
    displayError('缺少必需参数: --materials (-m)');
    console.log('用法: review-scoring evaluate -c <条款库路径> -m <材料路径>');
    return 1;
  }

  return await getCliRunner().evaluate(args.clauseLibrary, args.materials, args.output);
}

/**
 * 执行报告生成命令
 */
async function executeGenerateReport(args: CliArgs): Promise<number> {
  if (!args.output) {
    displayError('缺少必需参数: --output (-o)');
    console.log('用法: review-scoring report -o <输出文件> [-f <格式>]');
    return 1;
  }

  const outputPath = path.resolve(args.output);
  const format = args.format || 'html';

  displayTitle('生成评估报告');
  displayInfo(`输出文件: ${outputPath}`);
  displayInfo(`格式: ${format}`);
  displayLine();

  displayInfo('注意: 报告生成需要先执行评估并保存评估结果');
  displayInfo('请使用 evaluate 命令先执行评估');

  return 1;
}

/**
 * 执行 CSV 导出命令
 */
async function executeExportCsv(args: CliArgs): Promise<number> {
  if (!args.output) {
    displayError('缺少必需参数: --output (-o)');
    console.log('用法: review-scoring export -o <输出文件> [-f csv]');
    return 1;
  }

  const outputPath = path.resolve(args.output);

  displayTitle('导出整改清单');
  displayInfo(`输出文件: ${outputPath}`);
  displayLine();

  displayInfo('注意: 导出需要先执行评估并保存评估结果');
  displayInfo('请使用 evaluate 命令先执行评估');

  return 1;
}

/**
 * 运行 CLI
 */
export async function runCli(args: string[]): Promise<number> {
  const parsedArgs = parseArgs(args);

  // 版本
  if (parsedArgs.version) {
    console.log(`评审现场模拟评分系统 v${VERSION}`);
    return 0;
  }

  // 帮助
  if (parsedArgs.help) {
    showHelp();
    return 0;
  }

  // 无命令时显示帮助
  if (!parsedArgs.command) {
    showHelp();
    return 0;
  }

  // 执行命令
  switch (parsedArgs.command) {
    case 'evaluate':
      return await executeEvaluate(parsedArgs);
    case 'report':
      return await executeGenerateReport(parsedArgs);
    case 'export':
      return await executeExportCsv(parsedArgs);
    default:
      displayError(`未知命令: ${parsedArgs.command}`);
      showHelp();
      return 1;
  }
}

// 如果是直接运行此文件
if (require.main === module) {
  const args = process.argv.slice(2);
  runCli(args)
    .then(code => process.exit(code))
    .catch(err => {
      console.error('CLI 执行错误:', err);
      process.exit(1);
    });
}