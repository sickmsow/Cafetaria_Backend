// lambda/auth/login.js
require('dotenv').config();
const { loginUser } = require('../../src/services/cognitoService');

/**
 * Public endpoint - User login
 * No authorizer needed
 */
exports.post = async (event) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': 'http://localhost:5173',
    'Access-Control-Allow-Credentials': 'true',
    'Content-Type': 'application/json'
  };

  try {
    const body = JSON.parse(event.body || '{}');
    const { email, password } = body;

    if (!email || !password) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ error: 'Email and password required' })
      };
    }

    console.log('Login attempt for:', email);

    const auth = await loginUser(email, password);
    const result = auth.AuthenticationResult;

    if (!result?.AccessToken || !result?.RefreshToken) {
      return {
        statusCode: 401,
        headers: corsHeaders,
        body: JSON.stringify({ error: 'Invalid credentials' })
      };
    }

    console.log('Login successful for:', email);

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        success: true,
        message: 'Login successful',
        tokens: {
          accessToken: result.AccessToken,
          refreshToken: result.RefreshToken,
          idToken: result.IdToken,
          expiresIn: result.ExpiresIn
        }
      })
    };

  } catch (err) {
    console.error('Login failed:', err);
    
    return {
      statusCode: 401,
      headers: corsHeaders,
      body: JSON.stringify({ 
        error: 'Login failed',
        message: err.message
      })
    };
  }
};