# vite-agent-spec

一个用于 Agent 配置管理的 Vite 插件。在 YAML 中定义 Agent 规格，自动合并多环境配置，通过 JSON Schema 进行校验，并在构建时自动生成 TypeScript 类型。

## 功能特性

- **YAML → JS 转换** — 在代码中直接导入 `.agent.spec.yaml` 文件，插件在构建时自动将其转换为 JS 模块
- **多环境配置合并** — 定义 `base.yaml` 作为通用默认值，`env-{dev|prod|...}.yaml` 用于各环境的覆盖配置，通过深度合并生效
- **JSON Schema 校验** — 在 `vite build` 时自动校验所有 Agent 配置是否符合 Schema
- **自动生成 TypeScript 类型** — 从 JSON Schema 自动推导 `AgentConfig`、`UiConfig`、`ContextRule` 接口以及 `*.agent.spec.yaml` 的模块声明
- **HMR 监听** — 在 `vite dev` 模式下，YAML 文件或 Schema 的修改会触发类型重新生成和页面热重载

---

## 安装

由于该插件尚未发布到 npm 仓库，需要通过本地方式安装使用。

### 方式一：通过 npm link（推荐）

```bash
# 1. 克隆或下载本仓库到本地
git clone https://github.com/ikunhx/vite-agent-spec.git

# 2. 进入插件目录，安装依赖并构建
cd vite-agent-spec
npm install
npm run build

# 3. 创建全局 link
npm link

# 4. 在你的 Vite 项目中链接插件
cd /path/to/your/vite-project
npm link vite-agent-spec
```

### 方式二：通过 file: 路径引用

```bash
# 1. 将 vite-agent-spec 目录放在你的项目同级或其他位置

# 2. 在项目的 package.json 中添加依赖
npm install file:../vite-agent-spec
```

> 需要 Vite 5+（作为 devDependency）和 Node.js 18+。

---

## 快速开始

### 1. 目录结构

在你的 Vite 项目中创建以下目录结构：

```
src/
└── spec/
    ├── schema/
    │   └── agent.schema.json      # JSON Schema 定义
    ├── config/
    │   ├── base.yaml              # 共享默认配置
    │   ├── env-dev.yaml           # 开发环境覆盖
    │   └── env-prod.yaml          # 生产环境覆盖
    └── agents/
        ├── customer-service.agent.spec.yaml
        ├── faq-bot.agent.spec.yaml
        └── ...                     # 更多 Agent 规格文件
```

### 2. 定义 Schema（`agent.schema.json`）

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "required": ["agentName", "systemPrompt"],
  "properties": {
    "agentName": { "type": "string" },
    "version": { "type": "string", "default": "1.0.0" },
    "systemPrompt": { "type": "string" },
    "uiConfig": {
      "type": "object",
      "properties": {
        "avatar": { "type": "string" },
        "color": { "type": "string", "pattern": "^#[0-9A-Fa-f]{6}$" },
        "openingStatement": { "type": "string" },
        "suggestedQuestions": { "type": "array", "items": { "type": "string" } },
        "showThoughts": { "type": "boolean", "default": false }
      }
    },
    "contextRule": {
      "type": "object",
      "properties": {
        "maxHistory": { "type": "integer", "minimum": 1, "default": 20 },
        "includeSystemPrompt": { "type": "boolean", "default": true },
        "trimStrategy": { "type": "string", "enum": ["latest", "earliest", "smart"], "default": "smart" }
      }
    }
  }
}
```

### 3. 编写基础和环境配置文件

**`src/spec/config/base.yaml`** — 所有环境共享的配置：

```yaml
version: "1.0.0"
uiConfig:
  avatar: "🤖"
  color: "#4F46E5"
  showThoughts: false
contextRule:
  maxHistory: 20
  includeSystemPrompt: true
  trimStrategy: "smart"
```

**`src/spec/config/env-dev.yaml`** — 开发环境覆盖：

```yaml
uiConfig:
  showThoughts: true
contextRule:
  maxHistory: 10
```

**`src/spec/config/env-prod.yaml`** — 生产环境覆盖：

```yaml
uiConfig:
  showThoughts: false
contextRule:
  maxHistory: 30
```

### 4. 创建 Agent 规格文件

**`src/spec/agents/customer-service.agent.spec.yaml`**：

```yaml
agentName: "Customer Service Agent"
systemPrompt: |
  You are a friendly customer service assistant.
  Always respond in a polite and helpful manner.
uiConfig:
  avatar: "👩‍💼"
  color: "#10B981"
  openingStatement: "Hello! How can I assist you today?"
  suggestedQuestions:
    - "How do I track my order?"
    - "What is your return policy?"
```

### 5. 配置 `vite.config.ts`

> 无论使用 `npm link` 还是 `file:` 方式安装，导入写法都一样：

```ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { vitePluginSpec } from 'vite-agent-spec'

export default defineConfig({
  plugins: [
    vue(),
    vitePluginSpec({
      specDir: 'src/spec',
      configDir: 'src/spec/config',
      agentsDir: 'src/spec/agents',
      schemaPath: 'src/spec/schema/agent.schema.json',
      typesOutputPath: 'src/spec/agent-types.d.ts',
      environment: 'dev'
    })
  ]
})
```

### 6. 在组件中导入使用

```vue
<script setup lang="ts">
import customerService from './spec/agents/customer-service.agent.spec.yaml'

console.log(customerService.agentName)   // "Customer Service Agent"
console.log(customerService.uiConfig?.avatar)  // "👩‍💼"
console.log(customerService.contextRule?.maxHistory)  // 10（来自 env-dev）
</script>
```

---

## 配置合并机制

转换 `.agent.spec.yaml` 时，插件按以下顺序执行**深度合并**：

```
base.yaml  →  env-{environment}.yaml  →  {agent}.agent.spec.yaml
  (第一层)       (第二层)                    (第三层 — 优先级最高)
```

例如，使用 `environment: 'dev'` 时：

| 字段 | base.yaml | env-dev.yaml | agent spec | 最终值 |
|---|---|---|---|---|
| `version` | `"1.0.0"` | — | — | `"1.0.0"` |
| `uiConfig.showThoughts` | `false` | `true` | — | `true` |
| `contextRule.maxHistory` | `20` | `10` | — | `10` |
| `agentName` | — | — | `"Customer Service..."` | `"Customer Service..."` |

---

## 插件选项

| 选项 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `specDir` | `string` | `'src/spec'` | 所有规格文件的根目录 |
| `configDir` | `string` | `'src/spec/config'` | `base.yaml` 和 `env-*.yaml` 所在目录 |
| `agentsDir` | `string` | `'src/spec/agents'` | `*.agent.spec.yaml` 文件所在目录 |
| `schemaPath` | `string` | `'src/spec/schema/agent.schema.json'` | JSON Schema 文件路径 |
| `typesOutputPath` | `string` | `'src/spec/agent-types.d.ts'` | 自动生成类型的输出路径 |
| `environment` | `string` | `'dev'` | 当前环境名称（加载 `env-{env}.yaml`） |

---

## 自动生成的类型

插件读取 `agent.schema.json` 并生成 `.d.ts` 文件：

```ts
// 自动生成: src/spec/agent-types.d.ts

export interface UiConfig {
  avatar?: string;
  color?: string;
  openingStatement?: string;
  suggestedQuestions?: string[];
  showThoughts?: boolean;
}

export interface ContextRule {
  maxHistory?: number;
  includeSystemPrompt?: boolean;
  trimStrategy?: "latest" | "earliest" | "smart";
}

export interface AgentConfig {
  agentName: string;
  version?: string;
  systemPrompt: string;
  uiConfig?: UiConfig;
  contextRule?: ContextRule;
}

declare module '*.agent.spec.yaml' {
  const config: AgentConfig;
  export default config;
}
```

这样导入 YAML 文件时就能获得完整的 TypeScript 类型支持。

---

## 编程式 API

插件还导出了工具函数供直接使用：

```ts
import { parseAgentConfig, parseAllAgentConfigs, validateAgentConfig, generateTypes } from 'vite-agent-spec'

// 解析单个 Agent 配置
const config = await parseAgentConfig('./agents/my-agent.agent.spec.yaml', './config', 'dev')

// 解析目录下所有 Agent
const allConfigs = await parseAllAgentConfigs('./agents', './config', 'prod')

// 校验配置
const result = validateAgentConfig(config, 'my-agent')

// 从 Schema 生成类型
await generateTypes('./schema/agent.schema.json', './agent-types.d.ts')
```

### 导出列表

| 导出项 | 说明 |
|---|---|
| `vitePluginSpec` (默认) | Vite 插件函数 |
| `parseAgentConfig` | 解析单个 Agent YAML（含配置合并） |
| `parseAllAgentConfigs` | 解析目录下所有 Agent |
| `readYamlFile` | 读取并解析任意 YAML 文件 |
| `validateAgentConfig` | 校验 Agent 配置对象 |
| `validateSchema` | 校验 JSON Schema 文件 |
| `validateAllConfigs` | 校验所有配置是否符合 Schema |
| `generateTypes` | 从 JSON Schema 生成 TypeScript 类型 |

---

## 构建输出

执行 `vite build` 后，Agent 配置会**内联**到 JS 打包文件中 — `dist/` 目录下不会有单独的 YAML 或 JSON 文件。transform 钩子将每个 `.agent.spec.yaml` 导入转换为：

```js
export default { agentName: "...", systemPrompt: "...", ... };
```

## 许可证

MIT
