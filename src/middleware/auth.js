const jwt = require('jsonwebtoken');
const jwksClient = require('jwks-rsa');
require('dotenv').config();


const client = jwksClient({
  jwksUri: `https://cognito-idp.${process.env.COGNITO_REGION}.amazonaws.com/${process.env.COGNITO_USER_POOL_ID}/.well-known/jwks.json`,
  cache: true,
  cacheMaxAge: 600000, // 10 minutes
  rateLimit: true,
  jwksRequestsPerMinute: 10
});

function getKey(header, callback) {
  client.getSigningKey(header.kid, (err, key) => {
    if (err) return callback(err);
    const signingKey = key.getPublicKey();
    callback(null, signingKey);
  });
}

function verifyToken(token) {
  return new Promise((resolve, reject) => {
    jwt.verify(
      token,
      getKey,
      {
        issuer: `https://cognito-idp.${process.env.COGNITO_REGION}.amazonaws.com/${process.env.COGNITO_USER_POOL_ID}`,
        audience: process.env.COGNITO_CLIENT_ID
      },
      (err, decoded) => {
        if (err) reject(err);
        else resolve(decoded);
      }
    );
  });
}

async function authenticateMiddleware(request, reply) {
  try {
    // Debug: Log all cookies received
    console.log('🍪 Cookies received:', request.cookies);
    
    // Extract token from HTTP-only cookie
    const token = request.cookies?.idToken;
    
    if (!token) {
      console.log('❌ No idToken cookie found');
      return reply.status(401).send({ 
        error: 'Authentication required',
        code: 'MISSING_TOKEN'
      });
    }

    console.log('✅ Found idToken cookie (length:', token.length, ')');
    
    const decoded = await verifyToken(token);
    
    // Attach user info to request
    request.user = {
      id: decoded.sub,
      email: decoded.email,
      cognitoUsername: decoded['cognito:username'],
      tokenIssuedAt: decoded.iat,
      tokenExpiresAt: decoded.exp
    };

    console.log('✅ Token verified, user:', request.user.email);

  } catch (err) {
    request.log.error({ err }, 'Token verification failed');
    
    return reply.status(401).send({ 
      error: 'Invalid or expired token',
      code: 'INVALID_TOKEN'
    });
  }
}

// Helper function to set secure cookies
function setAuthCookie(reply, token, maxAge = 3600000) {
  const isProduction = process.env.NODE_ENV === 'production';
  
  reply.setCookie('idToken', token, {
    httpOnly: true,
    secure: false, // Set to true in production
    sameSite: 'lax', // Changed from 'strict' for cross-origin during dev
    maxAge, // milliseconds
    path: '/',
  });
  
  console.log('✅ Cookie set with options:', {
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    maxAge,
    path: '/',
    domain: 'localhost'
  });
}

// Helper function to clear auth cookie
function clearAuthCookie(reply) {
  reply.clearCookie('idToken', {
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    path: '/',
  });
}

module.exports = {
  authenticateMiddleware,
  verifyToken,
  setAuthCookie,
  clearAuthCookie
};