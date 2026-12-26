import { validate, diffSchemas } from '../src/index.mjs';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS },
  });
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }
    const url = new URL(request.url);

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return json({
        service: 'contract-diff',
        version: '0.1.0',
        status: 'ok',
        endpoints: ['POST /validate', 'POST /diff'],
      });
    }

    if (request.method === 'POST' && url.pathname === '/validate') {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'Invalid JSON body' }, 400);
      }
      if (!body || typeof body !== 'object' || !('schema' in body) || !('data' in body)) {
        return json({ error: 'Expected { schema, data }' }, 400);
      }
      return json(validate(body.schema, body.data));
    }

    if (request.method === 'POST' && url.pathname === '/diff') {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'Invalid JSON body' }, 400);
      }
      if (!body || typeof body !== 'object' || !body.oldSchema || !body.newSchema) {
        return json({ error: 'Expected { oldSchema, newSchema }' }, 400);
      }
      return json(diffSchemas(body.oldSchema, body.newSchema));
    }

    return json({ error: 'Not found' }, 404);
  },
};
