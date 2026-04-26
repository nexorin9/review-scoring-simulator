# 评审现场模拟评分系统

模拟等级评审专家现场检查逻辑，对科室提交材料做完整性评分，输出整改优先级清单（按评审失分概率排序）。

## 项目简介

本工具帮助医院科室在等级评审准备阶段，自助检查提交材料的完整性，模拟专家现场评分逻辑，识别潜在失分项并生成整改建议。

**核心功能**：

- **评审条款库管理**：维护评审条款、检查项、权重等数据
- **材料完整性检测**：文件存在性、时间逻辑、内容自洽性检测
- **失分概率计算**：基于材料缺陷度、历史失分率、条款权重计算失分概率
- **整改优先级排序**：按失分概率降序输出整改清单
- **HTML 报告生成**：可视化展示条款缺陷和整改建议
- **CLI 交互界面**：命令行操作，支持评估、报告生成、CSV 导出

## 技术栈

- **语言**：TypeScript
- **运行时**：Node.js
- **构建工具**：TypeScript Compiler (tsc)
- **测试框架**：Jest + ts-jest

## 目录结构

```
review-scoring-simulator/
├── src/
│   ├── types/          # TypeScript 类型定义
│   ├── core/           # 核心业务逻辑
│   ├── engine/         # 规则引擎
│   ├── loaders/        # 材料加载器
│   ├── reporters/       # 报告生成器
│   ├── cli/            # 命令行界面
│   ├── config/         # 配置管理
│   └── utils/          # 工具函数
├── data/               # 示例数据和配置
├── tests/              # 测试文件
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

## 快速开始

### 安装

```bash
npm install
```

### 构建

```bash
npm run build
```

### 运行评估

```bash
# 评估科室材料
node dist/cli/index.js evaluate --clause-library data/sample-clause-library.json --materials data/sample-materials.csv

# 生成 HTML 报告
node dist/cli/index.js report --input data/output/evaluation-result.json

# 导出整改清单 CSV
node dist/cli/index.js export --input data/output/evaluation-result.json --format csv
```

### 运行测试

```bash
npm test
```

## 配置文件说明

### 条款库格式 (data/sample-clause-library.json)

```json
{
  "clauses": [
    {
      "id": "C1",
      "name": "医疗质量管理",
      "weight": 0.15,
      "historicalLossRate": 0.12,
      "checkItems": [...]
    }
  ]
}
```

### 材料目录格式 (data/sample-materials.csv)

```csv
材料名称,文件路径,提交状态
科室工作制度,documents/制度汇编.pdf,已提交
...
```

## 常见问题

### Q1: 支持哪些材料格式？
支持 JSON、CSV、YAML 三种格式的材料目录文件。材料文件应包含材料名称、文件路径、提交状态等字段。

### Q2: 如何添加自定义评审条款？
编辑 `data/sample-clause-library.json` 文件，按照 JSON 格式添加新条款。条款包含 ID、名称、权重、检查项等字段。

### Q3: 失分概率是如何计算的？
失分概率 P = f(材料缺陷度, 历史失分率, 条款权重)。缺陷度由文件缺失、时间矛盾、内容不一致等综合计算得出。

### Q4: 生成的报告保存在哪里？
默认保存在 `data/output/` 目录下，可通过 `--output` 参数指定其他路径。

### Q5: 如何查看完整的调试日志？
设置环境变量 `DEBUG=true` 后运行 CLI 命令，详细的调试信息会输出到 `logs/` 目录。

## 许可证

MIT License

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8qaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
