// routes/auth.js

const {
  registerUser,
  verifyUser,
  loginUser,
  logoutUser,
  refreshTokens
} = require('../services/cognitoService');

const { getItem } = require('../db/client');

const {
  setAuthCookies,
  clearAuthCookies
} = require('../middleware/auth');

async function authRoutes(fastify, options) {

  // 🚀 Register (Cognito SignUp)
  fastify.post('/register', async (request, reply) => {
    const { email, password } = request.body;

    try {
      const result = await registerUser(email, password);
      return { success: true, result };
    } catch (error) {
      fastify.log.error(error);
      return reply.status(400).send({
        error: error.message || 'Registration failed'
      });
    }
  });

  // 🚀 Confirm Registration
  fastify.post('/verify', async (request, reply) => {
    const { email, code } = request.body;

    try {
      const result = await verifyUser(email, code);
      return { success: true, result };
    } catch (error) {
      fastify.log.error(error);
      return reply.status(400).send({
        error: error.message || 'Verification failed'
      });
    }
  });

  // 🚀 Login → Set JWT cookies
  fastify.post('/login', async (request, reply) => {
    const startTime = Date.now();
    const { email, password } = request.body;

    if (!email || !password) {
      return reply.status(400).send({
        error: 'Email and password required'
      });
    }

    try {
      // Authenticate with Cognito
      const auth = await loginUser(email, password);
      const result = auth.AuthenticationResult;

      if (!result?.AccessToken || !result?.RefreshToken) {
        return reply.status(401).send({
          error: 'Invalid login'
        });
      }

      // Set cookies (stateless)
      setAuthCookies(reply, {
        accessToken: result.AccessToken,
        refreshToken: result.RefreshToken
      });

      fastify.log.info(
        `✅ Login completed in ${Date.now() - startTime}ms`
      );

      return {
        success: true,
        message: 'Login successful'
      };
    } catch (err) {
      fastify.log.error(err, 'Login failed');
      return reply.status(401).send({
        error: 'Login failed',
        details: err.message
      });
    }
  });

  // 🔄 Refresh access token (silent re-login)
  fastify.post('/refresh', async (request, reply) => {
    try {
      const refreshToken = request.cookies?.refresh_token;

      if (!refreshToken) {
        return reply.status(401).send({
          error: 'Missing refresh token'
        });
      }

      const tokens = await refreshTokens(refreshToken);

      setAuthCookies(reply, {
        accessToken: tokens.AccessToken
      });

      return { success: true };
    } catch (err) {
      fastify.log.error(err, 'Token refresh failed');
      clearAuthCookies(reply);

      return reply.status(401).send({
        error: 'Session expired'
      });
    }
  });

  // 🚀 Logout → Clear cookies + Cognito logout
  fastify.post('/logout', async (request, reply) => {
  const accessToken = request.cookies?.access_token;

  // Always clear cookies regardless of Cognito logout success
  clearAuthCookies(reply);

  // Try to logout from Cognito (best effort)
  if (accessToken) {
    try {
      await logoutUser(accessToken);
      fastify.log.info('User logged out from Cognito');
    } catch (err) {
      // Log but don't fail - cookies are already cleared
      fastify.log.warn('Cognito logout failed (token may be expired):', err.message);
    }
  }

  return {
    success: true,
    message: 'Logged out successfully'
  };
});

  // 🚀 Get logged-in user info
  fastify.get('/me', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const userId = request.user.id;
    const user = await getItem(process.env.USERS_TABLE, { id: userId });

    if (!user) {
      return reply.status(404).send({
        error: 'User not found',
        needsOnboarding: true
      });
    }

    return {
      id: user.id,
      email: user.email,
      role: user.role,
      phone: user.phone,
      allergies: user.allergies,
      dietary_restrictions: user.dietary_restrictions,
      createdAt: user.createdAt,
      needsOnboarding: false
    };
  });

  // 🚀 Onboarding status
  fastify.get('/status', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const userId = request.user.id;
    const user = await getItem(process.env.USERS_TABLE, { id: userId });

    return {
      exists: !!user,
      needsOnboarding: !user,
      userId,
      email: request.user.email
    };
  });
}

module.exports = authRoutes;
