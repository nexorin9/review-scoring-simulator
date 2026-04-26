/**
 * CLI 模块导出
 */

export { ReviewScoringCLI, main } from './main';
export { ClauseCommands } from './commands/ClauseCommands';
export { MaterialCommands } from './commands/MaterialCommands';
export { ScoreCommands } from './commands/ScoreCommands';
export { ReportCommands } from './commands/ReportCommands';
export * from './ui';

// Re-export CLI runner for direct command execution
export { runCli, parseArgs, VERSION } from './runner';
