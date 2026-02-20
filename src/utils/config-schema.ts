/**
 * Zod Schema for Runtime Configuration Validation
 * Provides runtime type validation for configuration values
 */

import { z } from 'zod';

/**
 * Schema for environment variable parsing (raw string values from .env)
 */
const envStringSchema = z.string();

const optionalEnvStringSchema = z.string().optional();

const envBooleanSchema = z.string().transform((val) => {
  return val.toLowerCase() === 'true';
});

/**
 * Parse a string to an integer
 */
const parseInt = (val: string): number => {
  const num = parseFloat(val);
  if (isNaN(num)) {
    throw new Error(`Invalid integer: ${val}`);
  }
  return Math.floor(num);
};

/**
 * Parse a string to a positive number
 */
const parsePositiveNumber = (val: string): number => {
  const num = parseFloat(val);
  if (isNaN(num)) {
    throw new Error(`Invalid number: ${val}`);
  }
  return num;
};

/**
 * Complete configuration schema using Zod
 * Validates all configuration fields with detailed error messages
 */
export const configSchema = z.object({
  // Wallet
  privateKey: envStringSchema
    .refine(
      (val) => /^[a-fA-F0-9]{64}$/.test(val.replace('0x', '')),
      'Invalid private key format. Must be 64 hex characters (with or without 0x prefix)'
    )
    .transform((val) => val.replace('0x', '')),

  polymarketWallet: optionalEnvStringSchema
    .refine(
      (val) => !val || /^0x[a-fA-F0-9]{40}$/.test(val),
      'Invalid Polymarket wallet address. Must be a valid Ethereum address (0x...)'
    ),

  // Polymarket API
  host: envStringSchema.url('Invalid HOST URL'),

  chainId: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val === 137 || val === 80002,
      'CHAIN_ID must be 137 (Polygon Mainnet) or 80002 (Amoy Testnet)'
    ),

  wsRtdsUrl: envStringSchema.url('Invalid WebSocket RTDS URL'),
  wsUserUrl: envStringSchema.url('Invalid WebSocket User URL'),

  // Strategy parameters
  positionSizePct: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val > 0 && val <= 1,
      'POSITION_SIZE_PCT must be between 0 and 1'
    ),

  gapThreshold: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val > 0 && val <= 1,
      'GAP_THRESHOLD must be between 0 and 1'
    ),

  moveThreshold: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val > 0 && val <= 1,
      'MOVE_THRESHOLD must be between 0 and 1'
    ),

  maxPositions: envStringSchema
    .transform(parseInt)
    .refine(
      (val) => val >= 1,
      'MAX_POSITIONS must be at least 1'
    ),

  minLiquidity: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val >= 0,
      'MIN_LIQUIDITY must be non-negative'
    ),

  maxHoldMinutes: envStringSchema
    .transform(parseInt)
    .refine(
      (val) => val >= 1,
      'MAX_HOLD_MINUTES must be at least 1'
    ),

  exitGapThreshold: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val > 0 && val <= 1,
      'EXIT_GAP_THRESHOLD must be between 0 and 1'
    ),

  maxTradeUsd: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val > 0,
      'MAX_TRADE_USD must be positive'
    ),

  maxEntrySlippage: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val >= 0 && val <= 1,
      'MAX_ENTRY_SLIPPAGE must be between 0 and 1'
    ),

  // Risk management
  maxDrawdown: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val > 0 && val <= 1,
      'MAX_DRAWDOWN must be between 0 and 1'
    ),

  stopLossPct: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val >= 0 && val <= 1,
      'STOP_LOSS_PCT must be between 0 and 1'
    ),

  // Volatility settings
  bbPeriod: envStringSchema
    .transform(parseInt)
    .refine(
      (val) => val > 0,
      'BB_PERIOD must be positive'
    ),

  bbStdDev: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val > 0,
      'BB_STD_DEV must be positive'
    ),

  volatilitySqueezeThreshold: envStringSchema
    .transform(parsePositiveNumber)
    .refine(
      (val) => val > 0,
      'VOLATILITY_SQUEEZE_THRESHOLD must be positive'
    ),

  // Mode settings
  backtest: envBooleanSchema,

  dryRun: envBooleanSchema,

  // Logging
  logLevel: envStringSchema.refine(
    (val) => ['error', 'warn', 'info', 'debug'].includes(val.toLowerCase()),
    'LOG_LEVEL must be one of: error, warn, info, debug'
  ),

  tradeHistoryPath: envStringSchema.min(1, 'TRADE_HISTORY_PATH cannot be empty'),

  // Binance fallback
  binanceFallbackEnabled: envBooleanSchema,

  binanceWsUrl: envStringSchema.url('Invalid Binance WebSocket URL'),

  // Proxy
  proxyUrl: optionalEnvStringSchema,

  // API credentials (optional, will be derived if not provided)
  apiKey: optionalEnvStringSchema,
  apiSecret: optionalEnvStringSchema,
  apiPassphrase: optionalEnvStringSchema,

  // Dashboard
  dashboardEnabled: envBooleanSchema,

  dashboardPort: envStringSchema
    .transform(parseInt)
    .refine(
      (val) => val >= 1 && val <= 65535,
      'DASHBOARD_PORT must be between 1 and 65535'
    ),
});

/**
 * Type inferred from the config schema
 */
export type ConfigInput = z.input<typeof configSchema>;
export type ConfigOutput = z.output<typeof configSchema>;

/**
 * Validation result with detailed error information
 */
export interface ValidationResult {
  success: boolean;
  data?: ConfigOutput;
  errors: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Validate configuration from environment variables
 * Returns detailed validation results
 */
export function validateConfig(envVars: Record<string, string | undefined>): ValidationResult {
  const result = configSchema.safeParse(envVars);

  if (result.success) {
    return {
      success: true,
      data: result.data,
      errors: [],
    };
  }

  // Transform Zod errors into our ValidationError format
  const errors: ValidationError[] = result.error.issues.map((err) => ({
    field: err.path.join('.'),
    message: err.message,
  }));

  return {
    success: false,
    errors,
  };
}

/**
 * Validate a single config field
 * Useful for runtime validation of updates
 */
export function validateConfigField(
  field: string,
  value: string | number | boolean
): { success: boolean; error?: string } {
  // Get the schema for this specific field
  const fieldSchema = configSchema.shape[field as keyof typeof configSchema.shape];

  if (!fieldSchema) {
    return { success: false, error: `Unknown field: ${field}` };
  }

  // For runtime updates, we accept direct values
  // Convert to the expected input type
  let inputValue: string;
  if (typeof value === 'boolean') {
    inputValue = value.toString();
  } else if (typeof value === 'number') {
    inputValue = value.toString();
  } else {
    inputValue = value;
  }

  const result = fieldSchema.safeParse(inputValue);

  if (result.success) {
    return { success: true };
  }

  return {
    success: false,
    error: result.error.issues[0]?.message || 'Validation failed',
  };
}

export default configSchema;
