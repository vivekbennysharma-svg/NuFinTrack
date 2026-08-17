import 'dotenv/config';
import { sql } from './db.js';

export const handler = async (event, context) => {
  const method = event.httpMethod;

  try {
    if (method === 'GET') {
      const userId = event.queryStringParameters?.userId;
      if (!userId) {
        return {
          statusCode: 400,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'Missing userId' })
        };
      }

      const history = await sql`
        SELECT * FROM transactions 
        WHERE user_id = ${userId} 
        ORDER BY created_at DESC;
      `;

      const [stats] = await sql`
        SELECT 
          COALESCE(SUM(CASE WHEN type = 'Credit' THEN amount ELSE -amount END), 0) AS balance,
          COALESCE(SUM(CASE WHEN type = 'Credit' AND created_at >= date_trunc('month', CURRENT_DATE) THEN amount ELSE 0 END), 0) AS month_credits,
          COALESCE(SUM(CASE WHEN type = 'Debit' AND created_at >= date_trunc('month', CURRENT_DATE) THEN amount ELSE 0 END), 0) AS month_debits
        FROM transactions 
        WHERE user_id = ${userId};
      `;

      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stats, history })
      };
    }

    if (method === 'POST') {
      const { userId, type, amount, description } = JSON.parse(event.body || '{}');

      const [tx] = await sql`
        INSERT INTO transactions (user_id, type, amount, description)
        VALUES (${userId},${type}, ${amount},${description || ''})
        RETURNING *;
      `;

      return {
        statusCode: 201,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tx)
      };
    }

    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method Not Allowed' })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err.message })
    };
  }
};
