# Review Scoring Simulator

Simulates the on-site inspection logic of hospital grade review experts, scoring the completeness of department-submitted materials, and outputting a prioritized remediation list (sorted by loss probability).

## Project Overview

This tool helps hospital departments self-check the completeness of submitted materials during grade review preparation, simulate expert scoring logic, identify potential scoring gaps, and generate remediation suggestions.

**Core Features**:

- **Review Clause Library Management**: Maintain review clauses, check items, weights, and other data
- **Material Completeness Detection**: File existence, temporal logic, and content consistency checks
- **Scoring Loss Probability Calculation**: Calculate loss probability based on material defects, historical loss rates, and clause weights
- **Remediation Priority Sorting**: Output remediation list in descending order of scoring loss probability
- **HTML Report Generation**: Visualize clause defects and remediation suggestions
- **CLI Interactive Interface**: Command-line operations supporting evaluation, report generation, and CSV export

## Tech Stack

- **Language**: TypeScript
- **Runtime**: Node.js
- **Build Tool**: TypeScript Compiler (tsc)
- **Testing Framework**: Jest + ts-jest

## Directory Structure

```
review-scoring-simulator/
├── src/
│   ├── types/          # TypeScript type definitions
│   ├── core/           # Core business logic
│   ├── engine/         # Rule engine
│   ├── loaders/         # Material loaders
│   ├── reporters/       # Report generators
│   ├── cli/            # Command-line interface
│   ├── config/         # Configuration management
│   └── utils/          # Utility functions
├── data/               # Sample data and configuration
├── tests/              # Test files
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

## Quick Start

### Installation

```bash
npm install
```

### Build

```bash
npm run build
```

### Run Evaluation

```bash
# Evaluate department materials
node dist/cli/index.js evaluate --clause-library data/sample-clause-library.json --materials data/sample-materials.csv

# Generate HTML report
node dist/cli/index.js report --input data/output/evaluation-result.json

# Export remediation list as CSV
node dist/cli/index.js export --input data/output/evaluation-result.json --format csv
```

### Run Tests

```bash
npm test
```

## Configuration

### Clause Library Format (data/sample-clause-library.json)

```json
{
  "clauses": [
    {
      "id": "C1",
      "name": "Medical Quality Management",
      "weight": 0.15,
      "historicalLossRate": 0.12,
      "checkItems": [...]
    }
  ]
}
```

### Materials Directory Format (data/sample-materials.csv)

```csv
Material Name,File Path,Submission Status
Department Work Regulations,documents/regulations.pdf,Submitted
...
```

## FAQ

### Q1: What material formats are supported?
Supports JSON, CSV, and YAML formats for material directory files. Material files should contain fields such as material name, file path, and submission status.

### Q2: How to add custom review clauses?
Edit the `data/sample-clause-library.json` file, adding new clauses in JSON format. Clauses contain fields such as ID, name, weight, and check items.

### Q3: How is scoring loss probability calculated?
Loss probability P = f(material defect level, historical loss rate, clause weight). Defect level is calculated from a combination of missing files, temporal contradictions, and content inconsistencies.

### Q4: Where are generated reports saved?
By default, reports are saved in the `data/output/` directory. Use the `--output` parameter to specify a different path.

### Q5: How to view complete debug logs?
Set the environment variable `DEBUG=true` before running CLI commands. Detailed debug information will be output to the `logs/` directory.

## License

MIT License

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
