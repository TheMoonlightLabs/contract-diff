import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { diffSchemas } from '../src/diff.mjs';

describe('diffSchemas', () => {
  it('detects breaking changes: removed property, new required, narrowed type, enum removal', () => {
    const oldSchema = {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: ['string', 'integer'] },
        status: { type: 'string', enum: ['open', 'closed'] },
        legacy: { type: 'string' },
      },
    };
    const newSchema = {
      type: 'object',
      required: ['id', 'status'],
      properties: {
        id: { type: 'string' },
        status: { type: 'string', enum: ['open'] },
        notes: { type: 'string' },
      },
    };

    const res = diffSchemas(oldSchema, newSchema);
    assert.equal(res.hasBreaking, true);
    const kinds = res.breaking.map((b) => b.kind).sort();
    assert.deepEqual(kinds, [
      'enum_value_removed',
      'property_removed',
      'required_added',
      'type_narrowed',
    ]);
    assert.equal(res.nonBreaking.some((n) => n.kind === 'property_added'), true);
  });

  it('reports no breaking changes for backward-compatible additions', () => {
    const oldSchema = {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'string', minLength: 3 },
      },
    };
    const newSchema = {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'string', minLength: 1 },
        tag: { type: 'string' },
      },
    };

    const res = diffSchemas(oldSchema, newSchema);
    assert.equal(res.hasBreaking, false);
    assert.equal(res.nonBreaking.length, 1);
  });
});
