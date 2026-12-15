import { startReadOnlyMcp } from '../index.mjs'
import { temperature } from './temperature.mjs'

const server = await startReadOnlyMcp([temperature])
console.log('资源管理 → MCP → 添加资源', server.url)
