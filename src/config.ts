/**
 * Configuration Management
 * Loads and validates environment variables for the trading bot
 * Uses Zod for runtime validation
 */

import dotenv from 'dotenv';
import type { Config } from './types/index.js';
import { validateConfig as validateConfigWithZod, type ValidationError } from './utils/config-schema.js';

// Load environment variables from .env file
dotenv.config();

// Store validation errors for dashboard API
let _validationErrors: ValidationError[] = [];

/**
 * Get validation errors from the last config load
 */
export function getValidationErrors(): ValidationError[] {
  return _validationErrors;
}

/**
 * Check if there are validation errors
 */
export function hasValidationErrors(): boolean {
  return _validationErrors.length > 0;
}

/**
 * Get a required environment variable or throw an error
 */
function getRequired(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

/**
 * Get an optional environment variable with a default value
 */
function getOptional(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

/**
 * Parse a boolean environment variable
 */
function parseBoolean(value: string): boolean {
  return value.toLowerCase() === 'true';
}

/**
 * Parse a number environment variable
 */
function parseNumber(value: string): number {
  const num = parseFloat(value);
  if (isNaN(num)) {
    throw new Error(`Invalid number value: ${value}`);
  }
  return num;
}

/**
 * Build env vars object for Zod validation
 * Maps environment variables to config schema fields
 */
function buildEnvVarsObject(): Record<string, string | undefined> {
  return {
    // Wallet
    privateKey: process.env.PRIVATE_KEY,
    polymarketWallet: process.env.POLYMARKET_WALLET,

    // Polymarket API
    host: getOptional('HOST', 'https://clob.polymarket.com'),
    chainId: getOptional('CHAIN_ID', '137'),
    wsRtdsUrl: getOptional('WS_RTDS_URL', 'wss://ws-subscriptions-clob.polymarket.com/ws/market'),
    wsUserUrl: getOptional('WS_USER_URL', 'wss://ws-subscriptions-clob.polymarket.com/ws/user'),

    // Strategy parameters
    positionSizePct: getOptional('POSITION_SIZE_PCT', '0.02'),
    gapThreshold: getOptional('GAP_THRESHOLD', '0.03'),
    moveThreshold: getOptional('MOVE_THRESHOLD', '0.02'),
    maxPositions: getOptional('MAX_POSITIONS', '3'),
    minLiquidity: getOptional('MIN_LIQUIDITY', '1000'),
    maxHoldMinutes: getOptional('MAX_HOLD_MINUTES', '12'),
    exitGapThreshold: getOptional('EXIT_GAP_THRESHOLD', '0.01'),
    maxTradeUsd: getOptional('MAX_TRADE_USD', '1.05'),
    maxEntrySlippage: getOptional('MAX_ENTRY_SLIPPAGE', '0.15'),

    // Risk management
    maxDrawdown: getOptional('MAX_DRAWDOWN', '0.10'),
    stopLossPct: getOptional('STOP_LOSS_PCT', '0'),

    // Volatility settings
    bbPeriod: getOptional('BB_PERIOD', '20'),
    bbStdDev: getOptional('BB_STD_DEV', '2'),
    volatilitySqueezeThreshold: getOptional('VOLATILITY_SQUEEZE_THRESHOLD', '0.005'),

    // Mode settings
    backtest: getOptional('BACKTEST', 'true'),
    dryRun: getOptional('DRY_RUN', 'true'),

    // Logging
    logLevel: getOptional('LOG_LEVEL', 'info'),
    tradeHistoryPath: getOptional('TRADE_HISTORY_PATH', './trades.csv'),

    // Binance fallback
    binanceFallbackEnabled: getOptional('BINANCE_FALLBACK_ENABLED', 'true'),
    binanceWsUrl: getOptional('BINANCE_WS_URL', 'wss://stream.binance.com:9443/ws'),

    // Proxy
    proxyUrl: process.env.PROXY_URL,

    // API credentials
    apiKey: process.env.API_KEY,
    apiSecret: process.env.API_SECRET,
    apiPassphrase: process.env.API_PASSPHRASE,

    // Dashboard
    dashboardEnabled: getOptional('DASHBOARD_ENABLED', 'true'),
    dashboardPort: getOptional('DASHBOARD_PORT', '3001'),
  };
}

/**
 * Validate configuration values using Zod
 * This is the Zod-powered validation that replaces the old validateConfig()
 */
function runZodValidation(): void {
  const envVars = buildEnvVarsObject();
  const result = validateConfigWithZod(envVars);

  _validationErrors = result.errors;

  if (!result.success) {
    const errorMessages = result.errors.map((e) => `${e.field}: ${e.message}`).join('; ');
    throw new Error(`Configuration validation failed: ${errorMessages}`);
  }
}

/**
 * Legacy validation - kept for backward compatibility
 * but now uses Zod internally
 */
function validateConfig(config: Config): void {
  // Zod validation is now done in loadConfig() before this is called
  // This function is kept for any additional custom validations if needed
  // For now, we rely on Zod for all validations

  // Legacy validations are handled by Zod schema
  // This function is kept for potential future custom validations
  void config; // Acknowledge unused parameter
}

/**
 * Load and validate configuration from environment variables
 */
export function loadConfig(): Config {
  // First, validate with Zod to catch all issues early
  runZodValidation();

  // If we get here, Zod validation passed
  // Now build the config object using the existing parsing logic
  const config: Config = {
    // Wallet - private key without 0x prefix
    privateKey: getRequired('PRIVATE_KEY').replace('0x', ''),
    // Polymarket Safe/proxy wallet (optional - uses EOA if not set)
    polymarketWallet: process.env.POLYMARKET_WALLET || undefined,

    // Polymarket
    host: getOptional('HOST', 'https://clob.polymarket.com'),
    chainId: parseNumber(getOptional('CHAIN_ID', '137')),
    wsRtdsUrl: getOptional('WS_RTDS_URL', 'wss://ws-subscriptions-clob.polymarket.com/ws/market'),
    wsUserUrl: getOptional('WS_USER_URL', 'wss://ws-subscriptions-clob.polymarket.com/ws/user'),

    // Strategy
    positionSizePct: parseNumber(getOptional('POSITION_SIZE_PCT', '0.02')),
    gapThreshold: parseNumber(getOptional('GAP_THRESHOLD', '0.03')),
    moveThreshold: parseNumber(getOptional('MOVE_THRESHOLD', '0.02')),
    maxPositions: parseNumber(getOptional('MAX_POSITIONS', '3')),
    minLiquidity: parseNumber(getOptional('MIN_LIQUIDITY', '1000')),
    maxHoldMinutes: parseNumber(getOptional('MAX_HOLD_MINUTES', '12')),
    exitGapThreshold: parseNumber(getOptional('EXIT_GAP_THRESHOLD', '0.01')),
    maxTradeUsd: parseNumber(getOptional('MAX_TRADE_USD', '1.05')), // $1.05 to avoid precision errors (CLOB min is $1)
    maxEntrySlippage: parseNumber(getOptional('MAX_ENTRY_SLIPPAGE', '0.15')), // 15% max slippage above signal price

    // Risk
    maxDrawdown: parseNumber(getOptional('MAX_DRAWDOWN', '0.10')),
    stopLossPct: parseNumber(getOptional('STOP_LOSS_PCT', '0')),

    // Volatility
    bbPeriod: parseNumber(getOptional('BB_PERIOD', '20')),
    bbStdDev: parseNumber(getOptional('BB_STD_DEV', '2')),
    volatilitySqueezeThreshold: parseNumber(getOptional('VOLATILITY_SQUEEZE_THRESHOLD', '0.005')),

    // Mode
    backtest: parseBoolean(getOptional('BACKTEST', 'true')),
    dryRun: parseBoolean(getOptional('DRY_RUN', 'true')),

    // Logging
    logLevel: getOptional('LOG_LEVEL', 'info'),
    tradeHistoryPath: getOptional('TRADE_HISTORY_PATH', './trades.csv'),

    // Binance
    binanceFallbackEnabled: parseBoolean(getOptional('BINANCE_FALLBACK_ENABLED', 'true')),
    binanceWsUrl: getOptional('BINANCE_WS_URL', 'wss://stream.binance.com:9443/ws'),

    // Proxy (for geo-restricted APIs like Binance)
    // Supports HTTP, HTTPS, SOCKS4, and SOCKS5 proxies
    // Examples: http://host:port, socks5://user:pass@host:port
    proxyUrl: process.env.PROXY_URL || undefined,

    // API credentials (optional, will be derived if not provided)
    apiKey: process.env.API_KEY || undefined,
    apiSecret: process.env.API_SECRET || undefined,
    apiPassphrase: process.env.API_PASSPHRASE || undefined,

    // Dashboard
    dashboardEnabled: parseBoolean(getOptional('DASHBOARD_ENABLED', 'true')),
    dashboardPort: parseNumber(getOptional('DASHBOARD_PORT', '3001')),
  };

  // Run legacy validation (mostly for future custom validations)
  validateConfig(config);

  return config;
}

/**
 * Get assets configuration
 */
export const SUPPORTED_ASSETS = ['BTC', 'ETH', 'SOL', 'XRP'] as const;

/**
 * Binance symbol mapping
 */
export const BINANCE_SYMBOLS: Record<string, string> = {
  BTC: 'btcusdt',
  ETH: 'ethusdt',
  SOL: 'solusdt',
  XRP: 'xrpusdt',
};

/**
 * Market keyword patterns for filtering 15-minute markets
 */
export const MARKET_PATTERNS = {
  timeframe: ['15min', '15-min', '15 min', '15m', '15 minute'],
  direction: ['up', 'down', 'higher', 'lower'],
  assets: ['BTC', 'Bitcoin', 'ETH', 'Ethereum', 'SOL', 'Solana', 'XRP'],
};

export default loadConfig;
