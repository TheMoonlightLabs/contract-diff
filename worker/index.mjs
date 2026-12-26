import { validate, diffSchemas } from '../src/index.mjs';
import { authorizePaidRequest } from '../src/paygate.mjs';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, PAYMENT-SIGNATURE, X-PAYMENT',
  'Access-Control-Expose-Headers': 'PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-Payment-Rail',
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...extraHeaders },
  });
}

export default {
  async fetch(request, env = {}, _ctx, fetchImpl = fetch) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }
    const url = new URL(request.url);

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return json({
        service: 'contract-diff',
        version: '0.1.0',
        status: 'ok',
        endpoints: ['POST /validate', 'POST /diff', 'POST /v1/diff/batch (x402 / Stripe API key)'],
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

    if (request.method === 'POST' && url.pathname === '/v1/diff/batch') {
      const auth = await authorizePaidRequest(request, env, fetchImpl);
      if (!auth.ok) {
        return json(auth.body, auth.status, auth.headers);
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'Invalid JSON body' }, 400);
      }
      if (!body || !Array.isArray(body.pairs) || body.pairs.length === 0 || body.pairs.length > 50) {
        return json({ error: 'Expected { pairs: [{ name?, oldSchema, newSchema }] } (1..50 pairs)' }, 400);
      }

      const results = body.pairs.map((pair, idx) => ({
        name: pair.name || `pair-${idx}`,
        result: diffSchemas(pair.oldSchema || {}, pair.newSchema || {}),
      }));

      const extraHeaders = { 'X-Payment-Rail': auth.rail };
      if (auth.rail === 'x402' && auth.settle) {
        const settlement = await auth.settle();
        if (!settlement.ok) {
          return json({ error: 'x402 settlement failed', details: settlement.raw }, 402);
        }
        extraHeaders['PAYMENT-RESPONSE'] = settlement.header;
      }

      return json(
        {
          ok: true,
          rail: auth.rail,
          payer: auth.payer,
          count: results.length,
          results,
        },
        200,
        extraHeaders
      );
    }

    return json({ error: 'Not found' }, 404);
  },
};
