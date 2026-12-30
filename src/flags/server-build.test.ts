import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');

describe('flags/server ESM build output', () => {
  it('exports ./flags/server as ESM without CJS require() calls', async () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    expect(pkg.exports['./flags/server']).toEqual({
      types: './dist/flags/server.d.mts',
      import: './dist/flags/server.mjs',
      default: './dist/flags/server.mjs'
    });

    const esmPath = path.join(ROOT, 'dist/flags/server.mjs');
    const dtsPath = path.join(ROOT, 'dist/flags/server.d.mts');
    const cjsPath = path.join(ROOT, 'dist/flags/server.js');
    expect(fs.existsSync(esmPath)).toBe(true);
    expect(fs.existsSync(dtsPath)).toBe(true);
    expect(fs.existsSync(cjsPath)).toBe(false);

    const esmSource = fs.readFileSync(esmPath, 'utf8');
    expect(esmSource).toMatch(/from "(?:node:)?crypto"/);
    expect(esmSource).toContain('from "semver"');
    expect(esmSource).not.toMatch(/\brequire\s*\(/);

    const mod = await import(esmPath);
    expect(typeof mod.FlagClient).toBe('function');
    expect(typeof mod.evaluateFlag).toBe('function');
    expect(mod.hashToBucket('flag-a', 'user-1', 'salt')).toBeTypeOf('number');
    expect(
      mod.allConditionsMatch([{ attribute: 'app_version', operator: 'semver_gte', value: '1.2.0' }], {
        app_version: '1.3.0'
      })
    ).toBe(true);
  });
});
