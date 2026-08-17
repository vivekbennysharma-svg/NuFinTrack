import 'dotenv/config';
import { sql } from './db.js';
import bcrypt from 'bcryptjs';

export const handler = async (event, context) => {
  // Allow preflight CORS
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
      },
      body: ''
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: `Method ${event.httpMethod} not allowed` })
    };
  }

  try {
    const { action, name, email, dob, password } = JSON.parse(event.body || '{}');

    if (action === 'signup') {
      const hash = await bcrypt.hash(password, 10);
      const [newUser] = await sql`
        INSERT INTO users (name, email, dob, password_hash)
        VALUES (${name},${email}, ${dob},${hash})
        RETURNING id, name, email, dob;
      `;
      return {
        statusCode: 201,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser)
      };
    }

    if (action === 'login') {
      const [user] = await sql`SELECT * FROM users WHERE LOWER(email) = LOWER(${email.trim()})`;
      if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        return {
          statusCode: 401,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: 'Invalid email or password' })
        };
      }
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user.id, name: user.name, email: user.email, dob: user.dob })
      };
    }

    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid action' })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err.message })
    };
  }
};
