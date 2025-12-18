// lambda/auth/verify.js
require('dotenv').config();
const { verifyUser } = require('../../src/services/cognitoService');

/**
 * Public endpoint - Email verification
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
    const { email, code } = body;

    if (!email || !code) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: 'Email and verification code required' 
        })
      };
    }

    console.log('Verification attempt for:', email);

    const result = await verifyUser(email, code);

    console.log('Verification successful for:', email);

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        success: true,
        message: 'Email verified successfully',
        result
      })
    };

  } catch (err) {
    console.error('Verification failed:', err);
    
    return {
      statusCode: 400,
      headers: corsHeaders,
      body: JSON.stringify({ 
        error: 'Verification failed',
        message: err.message || 'Invalid verification code'
      })
    };
  }
};