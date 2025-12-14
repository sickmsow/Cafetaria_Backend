// lambda/auth/register.js
require('dotenv').config();
const { registerUser } = require('../../src/services/cognitoService');

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

exports.post = async (event) => {
  try {
    const body = JSON.parse(event.body || '{}');
    const { email, password } = body;

    if (!email || !password) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({
          success: false,
          error: 'Email and password are required'
        })
      };
    }

    const result = await registerUser(email, password);

    return {
      statusCode: 201,
      headers: corsHeaders,
      body: JSON.stringify({
        success: true,
        message: 'Registration successful. Check your email for verification code.',
        result
      })
    };

  } catch (error) {
    console.error('Register error:', error);

    return {
      statusCode: 400,
      headers: corsHeaders,
      body: JSON.stringify({
        success: false,
        error: error.message || 'Registration failed'
      })
    };
  }
};