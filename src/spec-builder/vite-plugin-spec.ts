import type { Plugin } from 'vite';
import chokidar from 'chokidar';
import path from 'path';
import { parseAgentConfig } from './parser.js';
import { validateAgentConfig } from './validator.js';
import { generateTypes } from './type-generator.js';

export interface AgentPluginOptions {
  specDir?: string;
  configDir?: string;
  agentsDir?: string;
  schemaPath?: string;
  typesOutputPath?: string;
  environment?: string;
}

const DEFAULT_OPTIONS: AgentPluginOptions = {
  specDir: 'src/spec',
  configDir: 'src/spec/config',
  agentsDir: 'src/spec/agents',
  schemaPath: 'src/spec/schema/agent.schema.json',
  typesOutputPath: 'src/spec/agent-types.d.ts',
  environment: 'dev'
};

export const vitePluginSpec = (options: AgentPluginOptions = {}): Plugin => {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  console.log('[vite-plugin-spec] Initializing with options:', opts);
  
  return {
    name: 'vite-plugin-spec',
    
    async config() {
      const cwd = process.cwd();
      const schemaPath = path.resolve(cwd, opts.schemaPath!);
      const typesOutputPath = path.resolve(cwd, opts.typesOutputPath!);
      
      try {
        await generateTypes(schemaPath, typesOutputPath);
        console.log('[vite-plugin-spec] Types generated successfully');
      } catch (error) {
        console.error('[vite-plugin-spec] Failed to generate types:', error);
      }
    },
    
    async configureServer(server) {
      const cwd = process.cwd();
      const specDir = path.resolve(cwd, opts.specDir!);
      const schemaPath = path.resolve(cwd, opts.schemaPath!);
      const typesOutputPath = path.resolve(cwd, opts.typesOutputPath!);
      
      const watcher = chokidar.watch([
        path.join(specDir, '**/*.yaml'),
        path.join(specDir, '**/*.yml'),
        schemaPath
      ], {
        ignoreInitial: true,
        persistent: true
      });
      
      watcher.on('change', async (filePath) => {
        console.log(`[vite-plugin-spec] File changed: ${filePath}`);
        
        try {
          await generateTypes(schemaPath, typesOutputPath);
          console.log('[vite-plugin-spec] Types regenerated');
          
          server.ws.send({
            type: 'full-reload'
          });
        } catch (error) {
          console.error('[vite-plugin-spec] Error during hot update:', error);
        }
      });
      
      watcher.on('add', async (filePath) => {
        console.log(`[vite-plugin-spec] File added: ${filePath}`);
        
        try {
          await generateTypes(schemaPath, typesOutputPath);
        } catch (error) {
          console.error('[vite-plugin-spec] Error during file add:', error);
        }
      });
      
      watcher.on('unlink', async (filePath) => {
        console.log(`[vite-plugin-spec] File removed: ${filePath}`);
        
        try {
          await generateTypes(schemaPath, typesOutputPath);
        } catch (error) {
          console.error('[vite-plugin-spec] Error during file remove:', error);
        }
      });
    },
    
    async transform(code, id) {
      if (!id.endsWith('.agent.spec.yaml')) return null;
      
      console.log('[vite-plugin-spec] Transforming:', id);
      
      const cwd = process.cwd();
      const configDir = path.resolve(cwd, opts.configDir!);
      const environment = opts.environment!;
      
      try {
        const config = await parseAgentConfig(id, configDir, environment);
        
        const validationResult = validateAgentConfig(config, id);
        if (!validationResult.valid) {
          console.error('[vite-plugin-spec] Validation errors:');
          validationResult.errors.forEach(error => {
            console.error(`  - ${error.file}: ${error.field} - ${error.message}`);
          });
          throw new Error('Validation failed');
        }
        
        const jsonConfig = JSON.stringify(config);
        
        return `export default ${jsonConfig};`;
      } catch (error) {
        console.error('[vite-plugin-spec] Failed to transform agent spec:', error);
        throw error;
      }
    }
  };
};

export default vitePluginSpec;
