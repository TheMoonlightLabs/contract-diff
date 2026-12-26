import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../src/validator.mjs';

describe('validate', () => {
  it('validates basic object with required and types', () => {
    const schema = {
      type: 'object',
      required: ['id', 'count'],
      properties: {
        id: { type: 'string', minLength: 2 },
        count: { type: 'integer', minimum: 1, maximum: 10 },
      },
      additionalProperties: false,
    };

    assert.equal(validate(schema, { id: 'ab', count: 5 }).valid, true);
    assert.equal(validate(schema, { id: 'a', count: 5 }).valid, false);
    assert.equal(validate(schema, { id: 'ab', count: 1.5 }).valid, false);
    assert.equal(validate(schema, { id: 'ab', count: 5, extra: true }).valid, false);
    assert.equal(validate(schema, { id: 'ab' }).valid, false);
  });

  it('validates arrays, enums, const, and local $ref', () => {
    const schema = {
      $defs: {
        role: { type: 'string', enum: ['admin', 'member'] },
      },
      type: 'object',
      required: ['version', 'roles'],
      properties: {
        version: { const: 1 },
        roles: {
          type: 'array',
          minItems: 1,
          items: { $ref: '#/$defs/role' },
        },
      },
    };

    assert.equal(validate(schema, { version: 1, roles: ['admin'] }).valid, true);
    assert.equal(validate(schema, { version: 2, roles: ['admin'] }).valid, false);
    assert.equal(validate(schema, { version: 1, roles: [] }).valid, false);
    assert.equal(validate(schema, { version: 1, roles: ['guest'] }).valid, false);
  });

  it('validates oneOf and anyOf', () => {
    const schema = {
      oneOf: [
        { type: 'string', pattern: '^a' },
        { type: 'string', pattern: 'z$' },
      ],
    };
    assert.equal(validate(schema, 'abc').valid, true);
    assert.equal(validate(schema, 'xyz').valid, true);
    assert.equal(validate(schema, 'abz').valid, false);
    assert.equal(validate(schema, 'mid').valid, false);
  });
});
