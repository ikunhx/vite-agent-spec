export { vitePluginSpec as default, vitePluginSpec } from './spec-builder/vite-plugin-spec.js';
export { parseAgentConfig, parseAllAgentConfigs, readYamlFile } from './spec-builder/parser.js';
export { validateAgentConfig, validateSchema, validateAllConfigs } from './spec-builder/validator.js';
export { generateTypes } from './spec-builder/type-generator.js';
export type { AgentConfig, UiConfig, ContextRule } from './spec-builder/parser.js';
export type { ValidationError, ValidationResult } from './spec-builder/validator.js';
export type { AgentPluginOptions } from './spec-builder/vite-plugin-spec.js';
