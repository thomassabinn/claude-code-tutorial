// ============================================
// Structured Logger with Correlation IDs
// ============================================
// Provides JSON-structured logging for better observability.
// Each analysis run gets a correlation ID for tracing.

import { randomUUID } from 'crypto'

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

interface LogEntry {
  timestamp: string
  level: LogLevel
  message: string
  correlationId?: string
  module?: string
  data?: Record<string, unknown>
}

// Active correlation IDs per analysis
const activeCorrelations = new Map<string, string>()

export function createCorrelationId(analysisId: string): string {
  const id = randomUUID().substring(0, 8)
  activeCorrelations.set(analysisId, id)
  return id
}

export function getCorrelationId(analysisId: string): string | undefined {
  return activeCorrelations.get(analysisId)
}

export function clearCorrelationId(analysisId: string): void {
  activeCorrelations.delete(analysisId)
}

function formatLog(entry: LogEntry): string {
  if (process.env.NODE_ENV === 'development') {
    // Human-readable in dev
    const prefix = entry.correlationId ? `[${entry.correlationId}]` : ''
    const module = entry.module ? `[${entry.module}]` : ''
    const dataStr = entry.data ? ` ${JSON.stringify(entry.data)}` : ''
    return `${prefix}${module} ${entry.message}${dataStr}`
  }
  // JSON in production
  return JSON.stringify(entry)
}

function log(level: LogLevel, module: string, message: string, analysisId?: string, data?: Record<string, unknown>): void {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    module,
    correlationId: analysisId ? getCorrelationId(analysisId) : undefined,
    data,
  }

  const formatted = formatLog(entry)

  switch (level) {
    case 'error': console.error(formatted); break
    case 'warn': console.warn(formatted); break
    default: console.log(formatted)
  }
}

export const logger = {
  debug: (module: string, message: string, analysisId?: string, data?: Record<string, unknown>) =>
    log('debug', module, message, analysisId, data),
  info: (module: string, message: string, analysisId?: string, data?: Record<string, unknown>) =>
    log('info', module, message, analysisId, data),
  warn: (module: string, message: string, analysisId?: string, data?: Record<string, unknown>) =>
    log('warn', module, message, analysisId, data),
  error: (module: string, message: string, analysisId?: string, data?: Record<string, unknown>) =>
    log('error', module, message, analysisId, data),
}
