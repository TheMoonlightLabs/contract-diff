/**
 * Zero-dependency JSON Schema core validator (Draft-07 / 2020-12 subset).
 * Supports: type, required, properties, additionalProperties, items, enum, const,
 * minimum, maximum, minLength, maxLength, pattern, minItems, maxItems,
 * oneOf, anyOf, allOf, and local $ref (#/definitions/... or #/$defs/...).
 */

function resolvePointer(root, ref) {
  if (typeof ref !== 'string' || !ref.startsWith('#/')) {
    throw new Error(`Unsupported $ref: ${ref}`);
  }
  const parts = ref.slice(2).split('/').map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
  let cur = root;
  for (const part of parts) {
    if (cur === null || typeof cur !== 'object' || !(part in cur)) {
      throw new Error(`Unresolvable $ref: ${ref}`);
    }
    cur = cur[part];
  }
  return cur;
}

function getType(val) {
  if (val === null) return 'null';
  if (Array.isArray(val)) return 'array';
  return typeof val;
}

function matchesType(val, expected) {
  const actual = getType(val);
  if (expected === 'integer') {
    return typeof val === 'number' && Number.isInteger(val);
  }
  return actual === expected;
}

export function validate(schema, data, { rootSchema = schema, path = '$' } = {}) {
  const errors = [];

  if (typeof schema === 'boolean') {
    if (!schema) errors.push({ path, message: 'Schema is false' });
    return { valid: errors.length === 0, errors };
  }
  if (!schema || typeof schema !== 'object') {
    return { valid: true, errors };
  }

  if (schema.$ref) {
    const target = resolvePointer(rootSchema, schema.$ref);
    return validate(target, data, { rootSchema, path });
  }

  if ('const' in schema) {
    if (JSON.stringify(data) !== JSON.stringify(schema.const)) {
      errors.push({ path, message: `Expected const ${JSON.stringify(schema.const)}` });
    }
  }

  if (Array.isArray(schema.enum)) {
    const serialized = JSON.stringify(data);
    if (!schema.enum.some((item) => JSON.stringify(item) === serialized)) {
      errors.push({ path, message: `Value must be one of ${JSON.stringify(schema.enum)}` });
    }
  }

  if (schema.type !== undefined) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!allowed.some((t) => matchesType(data, t))) {
      errors.push({ path, message: `Expected type ${allowed.join('|')}, got ${getType(data)}` });
      return { valid: false, errors };
    }
  }

  if (typeof data === 'number') {
    if (schema.minimum !== undefined && data < schema.minimum) {
      errors.push({ path, message: `Value ${data} < minimum ${schema.minimum}` });
    }
    if (schema.maximum !== undefined && data > schema.maximum) {
      errors.push({ path, message: `Value ${data} > maximum ${schema.maximum}` });
    }
  }

  if (typeof data === 'string') {
    if (schema.minLength !== undefined && data.length < schema.minLength) {
      errors.push({ path, message: `Length ${data.length} < minLength ${schema.minLength}` });
    }
    if (schema.maxLength !== undefined && data.length > schema.maxLength) {
      errors.push({ path, message: `Length ${data.length} > maxLength ${schema.maxLength}` });
    }
    if (schema.pattern !== undefined) {
      const re = new RegExp(schema.pattern);
      if (!re.test(data)) {
        errors.push({ path, message: `String does not match pattern ${schema.pattern}` });
      }
    }
  }

  if (Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) {
      errors.push({ path, message: `Array length ${data.length} < minItems ${schema.minItems}` });
    }
    if (schema.maxItems !== undefined && data.length > schema.maxItems) {
      errors.push({ path, message: `Array length ${data.length} > maxItems ${schema.maxItems}` });
    }
    if (schema.items) {
      for (let i = 0; i < data.length; i++) {
        const res = validate(schema.items, data[i], { rootSchema, path: `${path}[${i}]` });
        errors.push(...res.errors);
      }
    }
  }

  if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
    if (Array.isArray(schema.required)) {
      for (const req of schema.required) {
        if (!(req in data)) {
          errors.push({ path: `${path}.${req}`, message: `Missing required property '${req}'` });
        }
      }
    }

    const props = schema.properties || {};
    for (const [key, val] of Object.entries(data)) {
      if (key in props) {
        const res = validate(props[key], val, { rootSchema, path: `${path}.${key}` });
        errors.push(...res.errors);
      } else if (schema.additionalProperties === false) {
        errors.push({ path: `${path}.${key}`, message: `Additional property '${key}' is not allowed` });
      } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
        const res = validate(schema.additionalProperties, val, { rootSchema, path: `${path}.${key}` });
        errors.push(...res.errors);
      }
    }
  }

  if (Array.isArray(schema.allOf)) {
    for (const sub of schema.allOf) {
      const res = validate(sub, data, { rootSchema, path });
      errors.push(...res.errors);
    }
  }

  if (Array.isArray(schema.anyOf)) {
    const anyOk = schema.anyOf.some((sub) => validate(sub, data, { rootSchema, path }).valid);
    if (!anyOk) {
      errors.push({ path, message: 'Value did not match anyOf schemas' });
    }
  }

  if (Array.isArray(schema.oneOf)) {
    const matches = schema.oneOf.filter((sub) => validate(sub, data, { rootSchema, path }).valid).length;
    if (matches !== 1) {
      errors.push({ path, message: `Expected exactly 1 oneOf match, got ${matches}` });
    }
  }

  return { valid: errors.length === 0, errors };
}
