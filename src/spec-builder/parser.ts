import fs from 'fs-extra';
import yaml from 'js-yaml';
import path from 'path';

export interface AgentConfig {
  agentName: string;
  version?: string;
  systemPrompt: string;
  uiConfig?: UiConfig;
  contextRule?: ContextRule;
}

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
  trimStrategy?: 'latest' | 'earliest' | 'smart';
}

const deepMerge = (target: Record<string, unknown>, source: Record<string, unknown>): Record<string, unknown> => {
  const result: Record<string, unknown> = { ...target };
  
  for (const key of Object.keys(source)) {
    const targetValue = target[key];
    const sourceValue = source[key];
    
    if (isPlainObject(targetValue) && isPlainObject(sourceValue)) {
      result[key] = deepMerge(targetValue, sourceValue);
    } else {
      result[key] = sourceValue;
    }
  }
  
  return result;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.prototype.toString.call(value) === '[object Object]';
};

export const readYamlFile = async <T>(filePath: string): Promise<T | null> => {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return yaml.load(content) as T;
  } catch {
    return null;
  }
};

export const parseAgentConfig = async (
  specPath: string,
  configDir: string,
  environment: string = 'dev'
): Promise<AgentConfig> => {
  const baseConfig = await readYamlFile<Record<string, unknown>>(path.join(configDir, 'base.yaml'));
  const envConfig = await readYamlFile<Record<string, unknown>>(path.join(configDir, `env-${environment}.yaml`));
  const agentConfig = await readYamlFile<Record<string, unknown>>(specPath);
  
  let mergedConfig: Record<string, unknown> = {};
  
  if (baseConfig) {
    mergedConfig = deepMerge(mergedConfig, baseConfig);
  }
  
  if (envConfig) {
    mergedConfig = deepMerge(mergedConfig, envConfig);
  }
  
  if (agentConfig) {
    mergedConfig = deepMerge(mergedConfig, agentConfig);
  }
  
  return mergedConfig as unknown as AgentConfig;
};

export const parseAllAgentConfigs = async (
  agentsDir: string,
  configDir: string,
  environment: string = 'dev'
): Promise<Record<string, AgentConfig>> => {
  const agentFiles = await fs.readdir(agentsDir);
  const agentSpecFiles = agentFiles.filter(file => file.endsWith('.agent.spec.yaml'));
  
  const result: Record<string, AgentConfig> = {};
  
  for (const file of agentSpecFiles) {
    const agentName = file.replace('.agent.spec.yaml', '');
    const specPath = path.join(agentsDir, file);
    const config = await parseAgentConfig(specPath, configDir, environment);
    result[agentName] = config;
  }
  
  return result;
};
