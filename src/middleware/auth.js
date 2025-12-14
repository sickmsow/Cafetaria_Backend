const jwt = require('jsonwebtoken');
const jwksClient = require('jwks-rsa');
require('dotenv').config();

/**
 * JWKS client (cached)
 */
const client = jwksClient({
  jwksUri: `https://cognito-idp.${process.env.COGNITO_REGION}.amazonaws.com/${process.env.COGNITO_USER_POOL_ID}/.well-known/jwks.json`,
  cache: true,
  cacheMaxAge: 60 * 60 * 1000, // 1 hour
  rateLimit: true,
  jwksRequestsPerMinute: 10
});

/**
 * Get signing key
 */
function getKey(header, callback) {
  client.getSigningKey(header.kid, (err, key) => {
    if (err) return callback(err);
    callback(null, key.getPublicKey());
  });
}

/**
 * Verify access token JWT
 */
function verifyAccessToken(token) {
  return new Promise((resolve, reject) => {
    jwt.verify(
      token,
      getKey,
      {
        issuer: `https://cognito-idp.${process.env.COGNITO_REGION}.amazonaws.com/${process.env.COGNITO_USER_POOL_ID}`,
        algorithms: ['RS256']
      },
      (err, decoded) => {
        if (err) return reject(err);

        if (decoded.token_use !== 'access') {
          return reject(new Error('Not an access token'));
        }

        resolve(decoded);
      }
    );
  });
}

/**
 * Authentication middleware (stateless)
 */
async function authenticateMiddleware(request, reply) {
  const start = Date.now();

  try {
    const accessToken = request.cookies?.access_token;

    if (!accessToken) {
      return reply.status(401).send({
        error: 'Authentication required',
        code: 'MISSING_TOKEN'
      });
    }

    const decoded = await verifyAccessToken(accessToken);

    // Attach user to request
    request.user = {
      id: decoded.sub,
      email: decoded.email,
      username: decoded.username || decoded['cognito:username'],
      scope: decoded.scope
    };

    console.log(
      `✅ Auth OK (${Date.now() - start}ms) for ${request.user.email}`
    );
  } catch (err) {
    console.error('❌ Auth failed:', err.message);

    return reply.status(401).send({
      error: 'Invalid or expired token',
      code: 'INVALID_TOKEN'
    });
  }
}

/**
 * Set auth cookies (after login or refresh)
 */
function setAuthCookies(reply, { accessToken, refreshToken }) {
  const isProd = process.env.NODE_ENV === 'production';

  reply.setCookie('access_token', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 15 * 60, // 15 minutes
    path: '/'
  });

  if (refreshToken) {
    reply.setCookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60, // 30 days
      path: '/auth/refresh'
    });
  }
}

/**
 * Clear auth cookies (logout)
 */
function clearAuthCookies(reply) {
  const opts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/'
  };

  reply.clearCookie('access_token', opts);
  reply.clearCookie('refresh_token', { ...opts, path: '/auth/refresh' });
}

module.exports = {
  authenticateMiddleware,
  verifyAccessToken,
  setAuthCookies,
  clearAuthCookies
};
