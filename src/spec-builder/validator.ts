import fs from 'fs-extra';
import path from 'path';
import type { AgentConfig } from './parser';

export interface ValidationError {
  field: string;
  message: string;
  file: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

const COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;
const TRIM_STRATEGIES = ['latest', 'earliest', 'smart'];

export const validateAgentConfig = (config: AgentConfig, filePath: string): ValidationResult => {
  const errors: ValidationError[] = [];

  if (!config.agentName || typeof config.agentName !== 'string' || config.agentName.trim().length === 0) {
    errors.push({
      field: 'agentName',
      message: 'agentName is required and must be a non-empty string',
      file: filePath
    });
  } else if (config.agentName.length > 255) {
    errors.push({
      field: 'agentName',
      message: 'agentName must be at most 255 characters',
      file: filePath
    });
  }

  if (!config.systemPrompt || typeof config.systemPrompt !== 'string' || config.systemPrompt.trim().length === 0) {
    errors.push({
      field: 'systemPrompt',
      message: 'systemPrompt is required and must be a non-empty string',
      file: filePath
    });
  }

  if (config.version !== undefined) {
    if (typeof config.version !== 'string') {
      errors.push({
        field: 'version',
        message: 'version must be a string',
        file: filePath
      });
    }
  }

  if (config.uiConfig !== undefined) {
    if (typeof config.uiConfig !== 'object' || config.uiConfig === null) {
      errors.push({
        field: 'uiConfig',
        message: 'uiConfig must be an object',
        file: filePath
      });
    } else {
      if (config.uiConfig.avatar !== undefined && typeof config.uiConfig.avatar !== 'string') {
        errors.push({
          field: 'uiConfig.avatar',
          message: 'uiConfig.avatar must be a string',
          file: filePath
        });
      }

      if (config.uiConfig.color !== undefined) {
        if (typeof config.uiConfig.color !== 'string') {
          errors.push({
            field: 'uiConfig.color',
            message: 'uiConfig.color must be a string',
            file: filePath
          });
        } else if (!COLOR_PATTERN.test(config.uiConfig.color)) {
          errors.push({
            field: 'uiConfig.color',
            message: 'uiConfig.color must be a valid hex color code (e.g., #FF0000)',
            file: filePath
          });
        }
      }

      if (config.uiConfig.openingStatement !== undefined && typeof config.uiConfig.openingStatement !== 'string') {
        errors.push({
          field: 'uiConfig.openingStatement',
          message: 'uiConfig.openingStatement must be a string',
          file: filePath
        });
      }

      if (config.uiConfig.suggestedQuestions !== undefined) {
        if (!Array.isArray(config.uiConfig.suggestedQuestions)) {
          errors.push({
            field: 'uiConfig.suggestedQuestions',
            message: 'uiConfig.suggestedQuestions must be an array',
            file: filePath
          });
        } else {
          config.uiConfig.suggestedQuestions.forEach((question, index) => {
            if (typeof question !== 'string') {
              errors.push({
                field: `uiConfig.suggestedQuestions[${index}]`,
                message: 'Each suggested question must be a string',
                file: filePath
              });
            }
          });
        }
      }

      if (config.uiConfig.showThoughts !== undefined && typeof config.uiConfig.showThoughts !== 'boolean') {
        errors.push({
          field: 'uiConfig.showThoughts',
          message: 'uiConfig.showThoughts must be a boolean',
          file: filePath
        });
      }
    }
  }

  if (config.contextRule !== undefined) {
    if (typeof config.contextRule !== 'object' || config.contextRule === null) {
      errors.push({
        field: 'contextRule',
        message: 'contextRule must be an object',
        file: filePath
      });
    } else {
      if (config.contextRule.maxHistory !== undefined) {
        if (typeof config.contextRule.maxHistory !== 'number') {
          errors.push({
            field: 'contextRule.maxHistory',
            message: 'contextRule.maxHistory must be a number',
            file: filePath
          });
        } else if (config.contextRule.maxHistory < 1) {
          errors.push({
            field: 'contextRule.maxHistory',
            message: 'contextRule.maxHistory must be at least 1',
            file: filePath
          });
        }
      }

      if (config.contextRule.includeSystemPrompt !== undefined && typeof config.contextRule.includeSystemPrompt !== 'boolean') {
        errors.push({
          field: 'contextRule.includeSystemPrompt',
          message: 'contextRule.includeSystemPrompt must be a boolean',
          file: filePath
        });
      }

      if (config.contextRule.trimStrategy !== undefined) {
        if (typeof config.contextRule.trimStrategy !== 'string') {
          errors.push({
            field: 'contextRule.trimStrategy',
            message: 'contextRule.trimStrategy must be a string',
            file: filePath
          });
        } else if (!TRIM_STRATEGIES.includes(config.contextRule.trimStrategy)) {
          errors.push({
            field: 'contextRule.trimStrategy',
            message: `contextRule.trimStrategy must be one of: ${TRIM_STRATEGIES.join(', ')}`,
            file: filePath
          });
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
};

export const validateSchema = async (schemaPath: string): Promise<ValidationResult> => {
  const errors: ValidationError[] = [];
  
  try {
    const schemaContent = await fs.readFile(schemaPath, 'utf-8');
    const schema = JSON.parse(schemaContent);
    
    if (!schema.type || schema.type !== 'object') {
      errors.push({
        field: 'schema.type',
        message: 'Schema must have type "object"',
        file: schemaPath
      });
    }
    
    if (!schema.required || !Array.isArray(schema.required)) {
      errors.push({
        field: 'schema.required',
        message: 'Schema must have a required array',
        file: schemaPath
      });
    }
    
    if (!schema.properties || typeof schema.properties !== 'object') {
      errors.push({
        field: 'schema.properties',
        message: 'Schema must have properties object',
        file: schemaPath
      });
    }
  } catch (error) {
    errors.push({
      field: 'schema',
      message: `Failed to read or parse schema: ${error instanceof Error ? error.message : 'Unknown error'}`,
      file: schemaPath
    });
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
};

export const validateAllConfigs = async (
  configs: Record<string, AgentConfig>,
  schemaPath: string
): Promise<ValidationResult> => {
  const errors: ValidationError[] = [];
  
  const schemaResult = await validateSchema(schemaPath);
  if (!schemaResult.valid) {
    errors.push(...schemaResult.errors);
  }
  
  for (const [name, config] of Object.entries(configs)) {
    const result = validateAgentConfig(config, name);
    if (!result.valid) {
      errors.push(...result.errors);
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
};
