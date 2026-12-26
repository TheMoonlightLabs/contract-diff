#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { validate, diffSchemas } from '../src/index.mjs';

function usage() {
  console.error(`Usage:
  contract-diff validate <schema.json> <data.json> [--json]
  contract-diff diff <old-schema.json> <new-schema.json> [--json]`);
  process.exit(2);
}

const args = process.argv.slice(2);
if (args.length < 3) usage();

const [cmd, fileA, fileB, ...flags] = args;
const jsonOut = flags.includes('--json');

let a, b;
try {
  a = JSON.parse(readFileSync(fileA, 'utf8'));
  b = JSON.parse(readFileSync(fileB, 'utf8'));
} catch (err) {
  console.error(`Error reading JSON: ${err.message}`);
  process.exit(2);
}

if (cmd === 'validate') {
  const res = validate(a, b);
  if (jsonOut) {
    console.log(JSON.stringify(res, null, 2));
  } else if (res.valid) {
    console.log('VALID');
  } else {
    for (const err of res.errors) {
      console.error(`- ${err.path}: ${err.message}`);
    }
  }
  process.exit(res.valid ? 0 : 1);
} else if (cmd === 'diff') {
  const res = diffSchemas(a, b);
  if (jsonOut) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    if (res.breaking.length > 0) {
      console.log(`BREAKING (${res.breaking.length}):`);
      for (const item of res.breaking) console.log(`  [!] ${item.path}: ${item.message}`);
    }
    if (res.nonBreaking.length > 0) {
      console.log(`NON-BREAKING (${res.nonBreaking.length}):`);
      for (const item of res.nonBreaking) console.log(`  [+] ${item.path}: ${item.message}`);
    }
    if (res.breaking.length === 0 && res.nonBreaking.length === 0) {
      console.log('NO CHANGES');
    }
  }
  process.exit(res.hasBreaking ? 1 : 0);
} else {
  usage();
}
