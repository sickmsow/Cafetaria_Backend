require('dotenv').config();

exports.post = async (event) => {
  try {
    console.log('🔐 Login request received');

    // Parse request body
    const body = JSON.parse(event.body || '{}');
    const { idToken } = body;

    // Validate input
    if (!idToken) {
      return {
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': 'http://localhost:5173',
          'Access-Control-Allow-Credentials': 'true'
        },
        body: JSON.stringify({
          error: 'ID token is required',
          code: 'MISSING_ID_TOKEN'
        })
      };
    }

    console.log('🔑 ID token received (length:', idToken.length, ')');

    // Base64 URL encode the JWT token to make it cookie-safe
    const encodedToken = Buffer.from(idToken).toString('base64url');

    // Set cookie options
    const isProduction = process.env.NODE_ENV === 'production';
    const maxAge = 3600000; // 1 hour in milliseconds
    
    // Build cookie string
    const cookieString = [
      `idToken=${encodedToken}`,
      `Max-Age=${Math.floor(maxAge / 1000)}`, // Convert to seconds
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      isProduction ? 'Secure' : ''
    ].filter(Boolean).join('; ');

    console.log('✅ Cookie created:', {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'Lax',
      maxAge,
      path: '/',
      encoded: true
    });

    // Return success response with Set-Cookie header
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': 'http://localhost:5173',
        'Access-Control-Allow-Credentials': 'true',
        'Set-Cookie': cookieString
      },
      body: JSON.stringify({
        success: true,
        message: 'Authentication successful'
      })
    };

  } catch (error) {
    console.error('❌ Login error:', error);

    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': 'http://localhost:5173',
        'Access-Control-Allow-Credentials': 'true'
      },
      body: JSON.stringify({
        success: false,
        error: 'Authentication failed',
        code: 'LOGIN_FAILED',
        details: error.message
      })
    };
  }
};

exports.options = async () => ({
  statusCode: 204,
  headers: {
    'Access-Control-Allow-Origin': 'http://localhost:5173',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
  },
  body: ''
});