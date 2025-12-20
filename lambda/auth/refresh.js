// lambda/auth/refresh.js
require('dotenv').config();
const {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
} = require('@aws-sdk/client-cognito-identity-provider');
const crypto = require('crypto');

const cognito = new CognitoIdentityProviderClient({
  region: process.env.COGNITO_REGION,
});

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

/**
 * Compute SECRET_HASH for Cognito
 */
function computeSecretHash(username) {
  const message = username + process.env.COGNITO_CLIENT_ID;
  const hmac = crypto.createHmac('sha256', process.env.COGNITO_CLIENT_SECRET);
  hmac.update(message);
  return hmac.digest('base64');
}

/**
 * Refresh access token using refresh token
 * Note: For REFRESH_TOKEN_AUTH, we don't need username in SECRET_HASH
 */
exports.post = async (event) => {
  try {
    const body = JSON.parse(event.body || '{}');
    const { refreshToken } = body;

    if (!refreshToken) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'Refresh token is required',
          code: 'MISSING_REFRESH_TOKEN'
        })
      };
    }

    console.log('Attempting to refresh token...');

    // Check if app client has a secret
    const hasSecret = process.env.COGNITO_CLIENT_SECRET && 
                      process.env.COGNITO_CLIENT_SECRET.length > 0;

    const authParams = {
      REFRESH_TOKEN: refreshToken,
    };

    // Only add SECRET_HASH if client has a secret configured
    // For REFRESH_TOKEN_AUTH, Cognito uses the client ID embedded in the refresh token
    if (hasSecret) {
      // We compute with empty username for refresh token flow
      authParams.SECRET_HASH = computeSecretHash('');
    }

    const command = new InitiateAuthCommand({
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      ClientId: process.env.COGNITO_CLIENT_ID,
      AuthParameters: authParams,
    });

    const response = await cognito.send(command);

    console.log('✅ Token refreshed successfully');

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        success: true,
        message: 'Token refreshed successfully',
        tokens: {
          accessToken: response.AuthenticationResult.AccessToken,
          idToken: response.AuthenticationResult.IdToken,
          expiresIn: response.AuthenticationResult.ExpiresIn,
        },
      })
    };

  } catch (err) {
    console.error('❌ Token refresh failed:', err);
    console.error('Error name:', err.name);
    console.error('Error message:', err.message);

    // Handle specific Cognito errors
    if (err.name === 'NotAuthorizedException') {
      return {
        statusCode: 401,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'Invalid or expired refresh token. Please login again.',
          code: 'INVALID_REFRESH_TOKEN'
        })
      };
    }

    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Token refresh failed',
        code: 'REFRESH_ERROR',
        details: err.message
      })
    };
  }
};