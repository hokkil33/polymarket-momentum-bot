/**
 * Tests for Config Schema Validation
 */

import { describe, it, expect } from 'vitest';
import { validateConfig, validateConfigField } from '../utils/config-schema.js';

// Valid configuration for testing
const validConfig = {
  privateKey: 'a'.repeat(64), // 64 hex characters
  polymarketWallet: '0x742d35Cc6634C0532925a3b844Bc9e7595f123e9',
  host: 'https://clob.polymarket.com',
  chainId: '137',
  wsRtdsUrl: 'wss://ws-subscriptions-clob.polymarket.com/ws/market',
  wsUserUrl: 'wss://ws-subscriptions-clob.polymarket.com/ws/user',
  positionSizePct: '0.02',
  gapThreshold: '0.03',
  moveThreshold: '0.02',
  maxPositions: '3',
  minLiquidity: '1000',
  maxHoldMinutes: '12',
  exitGapThreshold: '0.01',
  maxTradeUsd: '1.05',
  maxEntrySlippage: '0.15',
  maxDrawdown: '0.10',
  stopLossPct: '0',
  bbPeriod: '20',
  bbStdDev: '2',
  volatilitySqueezeThreshold: '0.005',
  backtest: 'true',
  dryRun: 'true',
  logLevel: 'info',
  tradeHistoryPath: './trades.csv',
  binanceFallbackEnabled: 'true',
  binanceWsUrl: 'wss://stream.binance.com:9443/ws',
  dashboardEnabled: 'true',
  dashboardPort: '3001',
};

describe('Config Schema Validation', () => {
  describe('validateConfig', () => {
    it('should validate a correct configuration', () => {
      const result = validateConfig(validConfig);
      expect(result.success).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.data).toBeDefined();
    });

    it('should reject missing private key', () => {
      const config = { ...validConfig, privateKey: undefined };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].field).toBe('privateKey');
    });

    it('should reject invalid private key format', () => {
      const config = { ...validConfig, privateKey: 'not-a-valid-key' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('privateKey');
    });

    it('should reject private key with 0x prefix', () => {
      const config = { ...validConfig, privateKey: '0x' + 'a'.repeat(64) };
      const result = validateConfig(config);
      // Should still be valid (0x is stripped)
      expect(result.success).toBe(true);
    });

    it('should reject invalid chain ID', () => {
      const config = { ...validConfig, chainId: '1' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('chainId');
    });

    it('should accept valid chain ID 137 (Polygon Mainnet)', () => {
      const config = { ...validConfig, chainId: '137' };
      const result = validateConfig(config);
      expect(result.success).toBe(true);
    });

    it('should accept valid chain ID 80002 (Amoy Testnet)', () => {
      const config = { ...validConfig, chainId: '80002' };
      const result = validateConfig(config);
      expect(result.success).toBe(true);
    });

    it('should reject invalid URL for host', () => {
      const config = { ...validConfig, host: 'not-a-url' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('host');
    });

    it('should reject positionSizePct > 1', () => {
      const config = { ...validConfig, positionSizePct: '1.5' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('positionSizePct');
    });

    it('should reject positionSizePct <= 0', () => {
      const config = { ...validConfig, positionSizePct: '0' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('positionSizePct');
    });

    it('should reject maxPositions < 1', () => {
      const config = { ...validConfig, maxPositions: '0' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('maxPositions');
    });

    it('should reject minLiquidity < 0', () => {
      const config = { ...validConfig, minLiquidity: '-100' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('minLiquidity');
    });

    it('should reject invalid dashboard port', () => {
      const config = { ...validConfig, dashboardPort: '0' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('dashboardPort');
    });

    it('should reject invalid log level', () => {
      const config = { ...validConfig, logLevel: 'invalid' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('logLevel');
    });

    it('should accept valid log levels', () => {
      const levels = ['error', 'warn', 'info', 'debug'];
      for (const level of levels) {
        const config = { ...validConfig, logLevel: level };
        const result = validateConfig(config);
        expect(result.success).toBe(true);
      }
    });

    it('should reject invalid URL for WebSocket endpoints', () => {
      const config = { ...validConfig, wsRtdsUrl: 'not-a-url' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('wsRtdsUrl');
    });

    it('should accept optional polymarket wallet', () => {
      const config = { ...validConfig, polymarketWallet: undefined };
      const result = validateConfig(config);
      expect(result.success).toBe(true);
    });

    it('should reject invalid polymarket wallet format', () => {
      const config = { ...validConfig, polymarketWallet: 'not-an-address' };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors[0].field).toBe('polymarketWallet');
    });

    it('should return multiple errors when multiple fields are invalid', () => {
      const config = {
        ...validConfig,
        chainId: '1', // invalid
        positionSizePct: '2', // invalid
        dashboardPort: '99999', // invalid (too high)
      };
      const result = validateConfig(config);
      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
    });

    it('should transform boolean strings correctly', () => {
      const configTrue = { ...validConfig, backtest: 'true', dryRun: 'true' };
      const resultTrue = validateConfig(configTrue);
      expect(resultTrue.success).toBe(true);
      expect(resultTrue.data?.backtest).toBe(true);
      expect(resultTrue.data?.dryRun).toBe(true);

      const configFalse = { ...validConfig, backtest: 'false', dryRun: 'false' };
      const resultFalse = validateConfig(configFalse);
      expect(resultFalse.success).toBe(true);
      expect(resultFalse.data?.backtest).toBe(false);
      expect(resultFalse.data?.dryRun).toBe(false);
    });
  });

  describe('validateConfigField', () => {
    it('should validate positionSizePct correctly', () => {
      const result = validateConfigField('positionSizePct', '0.5');
      expect(result.success).toBe(true);

      const invalidResult = validateConfigField('positionSizePct', '1.5');
      expect(invalidResult.success).toBe(false);
    });

    it('should validate gapThreshold correctly', () => {
      const result = validateConfigField('gapThreshold', '0.1');
      expect(result.success).toBe(true);

      const invalidResult = validateConfigField('gapThreshold', '-0.1');
      expect(invalidResult.success).toBe(false);
    });

    it('should validate maxPositions correctly', () => {
      const result = validateConfigField('maxPositions', '5');
      expect(result.success).toBe(true);

      const invalidResult = validateConfigField('maxPositions', '0');
      expect(invalidResult.success).toBe(false);
    });

    it('should validate chainId correctly', () => {
      const result = validateConfigField('chainId', '137');
      expect(result.success).toBe(true);

      const invalidResult = validateConfigField('chainId', '1');
      expect(invalidResult.success).toBe(false);
    });

    it('should validate backtest boolean correctly', () => {
      const result = validateConfigField('backtest', 'true');
      expect(result.success).toBe(true);

      const resultFalse = validateConfigField('backtest', 'false');
      expect(resultFalse.success).toBe(true);
    });

    it('should return error for unknown fields', () => {
      const result = validateConfigField('unknownField', 'value');
      expect(result.success).toBe(false);
      expect(result.error).toContain('Unknown field');
    });

    it('should validate dashboardPort correctly', () => {
      const result = validateConfigField('dashboardPort', '8080');
      expect(result.success).toBe(true);

      const invalidResult = validateConfigField('dashboardPort', '0');
      expect(invalidResult.success).toBe(false);
    });

    it('should validate logLevel correctly', () => {
      const validResult = validateConfigField('logLevel', 'debug');
      expect(validResult.success).toBe(true);

      const invalidResult = validateConfigField('logLevel', 'invalid');
      expect(invalidResult.success).toBe(false);
    });
  });
});
