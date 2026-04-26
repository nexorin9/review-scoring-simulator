/**
 * CLI 交互界面模块
 * 提供菜单导航、进度显示、结果展示等交互功能
 */

import * as readline from 'readline';

/**
 * 主菜单选项
 */
export interface MenuOption {
  key: string;
  label: string;
  description?: string;
}

/**
 * 进度条配置
 */
export interface ProgressConfig {
  total: number;
  current: number;
  label?: string;
  width?: number;
}

/**
 * 表格列定义
 */
export interface TableColumn<T> {
  header: string;
  width: number;
  render: (item: T) => string;
}

/**
 * 表格配置
 */
export interface TableConfig<T> {
  columns: TableColumn<T>[];
  items: T[];
}

/**
 * 显示主菜单
 */
export function displayMenu(title: string, options: MenuOption[]): void {
  console.log('\n' + '='.repeat(50));
  console.log(`  ${title}`);
  console.log('='.repeat(50));

  for (const option of options) {
    const key = `[${option.key.toUpperCase()}]`;
    console.log(`  ${key.padEnd(6)} ${option.label}`);
    if (option.description) {
      console.log(`         ${option.description}`);
    }
  }

  console.log('='.repeat(50));
}

/**
 * 显示子菜单标题
 */
export function displaySubMenu(title: string): void {
  console.log('\n--- ' + title + ' ---');
}

/**
 * 显示进度条
 */
export function displayProgress(config: ProgressConfig): void {
  const { total, current, label = '处理中', width = 30 } = config;

  // 计算进度百分比
  const percentage = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;

  // 计算已填充和未填充的方块数
  const filled = Math.round((percentage / 100) * width);
  const empty = width - filled;

  // 构建进度条字符串
  const progressBar = '█'.repeat(filled) + '░'.repeat(empty);

  // 清除当前行并显示进度
  process.stdout.write(`\r${label}: [${progressBar}] ${percentage}% (${current}/${total})`);

  // 如果完成，换行
  if (current >= total) {
    console.log();
  }
}

/**
 * 显示带时间的进度更新
 */
export function displayProgressWithTime(config: ProgressConfig): void {
  const { total, current, label = '处理中', width = 30 } = config;

  const percentage = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;
  const filled = Math.round((percentage / 100) * width);
  const empty = width - filled;
  const progressBar = '█'.repeat(filled) + '░'.repeat(empty);

  const now = new Date();
  const timeStr = now.toLocaleTimeString('zh-CN', { hour12: false });

  process.stdout.write(`\r[${timeStr}] ${label}: [${progressBar}] ${percentage}% (${current}/${total})`);

  if (current >= total) {
    console.log();
  }
}

/**
 * 显示处理结果
 */
export function displayResult(title: string, result: any, verbose: boolean = false): void {
  console.log('\n' + '-'.repeat(50));
  console.log(`  📊 ${title}`);
  console.log('-'.repeat(50));

  if (typeof result === 'string') {
    console.log(result);
  } else if (Array.isArray(result)) {
    console.log(`共 ${result.length} 项：`);
    if (verbose) {
      result.forEach((item, index) => {
        console.log(`  ${index + 1}. ${JSON.stringify(item, null, 2).split('\n').join('\n    ')}`);
      });
    } else {
      result.forEach((item, index) => {
        console.log(`  ${index + 1}. ${typeof item === 'object' ? JSON.stringify(item) : item}`);
      });
    }
  } else if (typeof result === 'object' && result !== null) {
    if (verbose) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      // 只显示关键字段
      for (const [key, value] of Object.entries(result)) {
        if (key === 'evaluatedAt' || key === 'generatedAt') {
          console.log(`  ${key}: ${new Date(value as string).toLocaleString('zh-CN')}`);
        } else if (typeof value === 'number') {
          console.log(`  ${key}: ${value}`);
        } else if (typeof value === 'string') {
          console.log(`  ${key}: ${value}`);
        } else if (Array.isArray(value)) {
          console.log(`  ${key}: [${value.length} 项]`);
        } else if (typeof value === 'object') {
          console.log(`  ${key}: {...}`);
        }
      }
    }
  } else {
    console.log(result);
  }

  console.log('-'.repeat(50));
}

/**
 * 显示成功消息
 */
export function displaySuccess(message: string): void {
  console.log(`\n✅ ${message}`);
}

/**
 * 显示错误消息
 */
export function displayError(message: string, error?: Error): void {
  console.log(`\n❌ ${message}`);
  if (error && error.message) {
    console.log(`   详情: ${error.message}`);
  }
}

/**
 * 显示警告消息
 */
export function displayWarning(message: string): void {
  console.log(`\n⚠️  ${message}`);
}

/**
 * 显示信息消息
 */
export function displayInfo(message: string): void {
  console.log(`\nℹ️  ${message}`);
}

/**
 * 显示分隔线
 */
export function displayLine(): void {
  console.log('-'.repeat(50));
}

/**
 * 显示标题
 */
export function displayTitle(title: string): void {
  console.log('\n' + '='.repeat(50));
  console.log(`  ${title}`);
  console.log('='.repeat(50));
}

/**
 * 创建交互式输入读取器
 */
export function createInterface(): readline.Interface {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
}

/**
 * 询问用户输入
 */
export async function askQuestion(question: string, rl: readline.Interface): Promise<string> {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer.trim());
    });
  });
}

/**
 * 询问用户确认
 */
export async function askConfirm(question: string, rl: readline.Interface): Promise<boolean> {
  const answer = await askQuestion(`${question} (y/N): `, rl);
  return answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes';
}

/**
 * 显示带格式的表格
 */
export function displayTable<T>(config: TableConfig<T>): void {
  const { columns, items } = config;

  // 计算总宽度
  const totalWidth = columns.reduce((sum, col) => sum + col.width + 1, 0);

  // 打印表头
  let headerLine = '┌' + '─'.repeat(totalWidth) + '┐\n';
  headerLine += '│';
  for (const col of columns) {
    const header = col.header.padEnd(col.width);
    headerLine += ` ${header} │`;
  }
  headerLine += '\n' + '├';
  for (const col of columns) {
    headerLine += '─'.repeat(col.width + 2) + '┼';
  }
  headerLine = headerLine.slice(0, -1) + '┤\n';

  console.log(headerLine.replace('┼', '┤').replace('┌', '┬').replace('┐', '┬'));

  // 打印数据行
  for (const item of items) {
    let row = '│';
    for (const col of columns) {
      const value = col.render(item).padEnd(col.width).substring(0, col.width);
      row += ` ${value} │`;
    }
    console.log(row);
  }

  // 打印表尾
  const footerLine = '└' + '─'.repeat(totalWidth) + '┘';
  console.log(footerLine.replace('┘', '┴').replace('┌', '├').replace('┼', '┤'));
}

/**
 * 清除屏幕
 */
export function clearScreen(): void {
  process.stdout.write('\x1B[2J\x1B[0f');
}

/**
 * 将输出打印到 stderr（保留 stdout 干净）
 */
export function logToStdErr(message: string): void {
  process.stderr.write(message + '\n');
}
