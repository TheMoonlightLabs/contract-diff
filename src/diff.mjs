/**
 * Breaking-change diff engine for JSON Schema / OpenAPI component schemas.
 * Detects backward-incompatible changes for consumers/producers.
 */

function normalizeType(t) {
  if (!t) return [];
  return Array.isArray(t) ? [...t].sort() : [t];
}

export function diffSchemas(oldSchema, newSchema, path = '$') {
  const breaking = [];
  const nonBreaking = [];

  if (!oldSchema || !newSchema || typeof oldSchema !== 'object' || typeof newSchema !== 'object') {
    if (JSON.stringify(oldSchema) !== JSON.stringify(newSchema)) {
      breaking.push({ path, kind: 'schema_changed', message: 'Schema definition changed incompatibly' });
    }
    return { breaking, nonBreaking, hasBreaking: breaking.length > 0 };
  }

  // Type narrowing check
  const oldTypes = normalizeType(oldSchema.type);
  const newTypes = normalizeType(newSchema.type);
  if (oldTypes.length > 0 && newTypes.length > 0) {
    const removedTypes = oldTypes.filter((t) => !newTypes.includes(t));
    const addedTypes = newTypes.filter((t) => !oldTypes.includes(t));
    if (removedTypes.length > 0) {
      breaking.push({
        path,
        kind: 'type_narrowed',
        message: `Removed allowed type(s): ${removedTypes.join(', ')}`,
      });
    }
    if (addedTypes.length > 0) {
      nonBreaking.push({
        path,
        kind: 'type_widened',
        message: `Added allowed type(s): ${addedTypes.join(', ')}`,
      });
    }
  }

  // Required properties check
  const oldReq = new Set(oldSchema.required || []);
  const newReq = new Set(newSchema.required || []);
  for (const req of newReq) {
    if (!oldReq.has(req)) {
      breaking.push({
        path: `${path}.${req}`,
        kind: 'required_added',
        message: `Property '${req}' became required`,
      });
    }
  }
  for (const req of oldReq) {
    if (!newReq.has(req)) {
      nonBreaking.push({
        path: `${path}.${req}`,
        kind: 'required_removed',
        message: `Property '${req}' is no longer required`,
      });
    }
  }

  // Enum values check
  if (Array.isArray(oldSchema.enum) && Array.isArray(newSchema.enum)) {
    const newSet = new Set(newSchema.enum.map((v) => JSON.stringify(v)));
    const oldSet = new Set(oldSchema.enum.map((v) => JSON.stringify(v)));
    for (const val of oldSchema.enum) {
      if (!newSet.has(JSON.stringify(val))) {
        breaking.push({
          path,
          kind: 'enum_value_removed',
          message: `Enum value ${JSON.stringify(val)} was removed`,
        });
      }
    }
    for (const val of newSchema.enum) {
      if (!oldSet.has(JSON.stringify(val))) {
        nonBreaking.push({
          path,
          kind: 'enum_value_added',
          message: `Enum value ${JSON.stringify(val)} was added`,
        });
      }
    }
  }

  // Numeric/string constraint tightening
  if (newSchema.minimum !== undefined && (oldSchema.minimum === undefined || newSchema.minimum > oldSchema.minimum)) {
    breaking.push({ path, kind: 'minimum_tightened', message: `minimum tightened to ${newSchema.minimum}` });
  }
  if (newSchema.maximum !== undefined && (oldSchema.maximum === undefined || newSchema.maximum < oldSchema.maximum)) {
    breaking.push({ path, kind: 'maximum_tightened', message: `maximum tightened to ${newSchema.maximum}` });
  }
  if (newSchema.minLength !== undefined && (oldSchema.minLength === undefined || newSchema.minLength > oldSchema.minLength)) {
    breaking.push({ path, kind: 'minLength_tightened', message: `minLength tightened to ${newSchema.minLength}` });
  }
  if (newSchema.maxLength !== undefined && (oldSchema.maxLength === undefined || newSchema.maxLength < oldSchema.maxLength)) {
    breaking.push({ path, kind: 'maxLength_tightened', message: `maxLength tightened to ${newSchema.maxLength}` });
  }

  // Properties recursion
  const oldProps = oldSchema.properties || {};
  const newProps = newSchema.properties || {};
  for (const key of Object.keys(oldProps)) {
    if (!(key in newProps)) {
      breaking.push({
        path: `${path}.${key}`,
        kind: 'property_removed',
        message: `Property '${key}' was removed`,
      });
    } else {
      const sub = diffSchemas(oldProps[key], newProps[key], `${path}.${key}`);
      breaking.push(...sub.breaking);
      nonBreaking.push(...sub.nonBreaking);
    }
  }
  for (const key of Object.keys(newProps)) {
    if (!(key in oldProps)) {
      nonBreaking.push({
        path: `${path}.${key}`,
        kind: 'property_added',
        message: `Optional property '${key}' was added`,
      });
    }
  }

  // Array items recursion
  if (oldSchema.items && newSchema.items) {
    const sub = diffSchemas(oldSchema.items, newSchema.items, `${path}[]`);
    breaking.push(...sub.breaking);
    nonBreaking.push(...sub.nonBreaking);
  }

  return {
    breaking,
    nonBreaking,
    hasBreaking: breaking.length > 0,
  };
}
