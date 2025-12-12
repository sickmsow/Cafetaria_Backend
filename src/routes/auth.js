const { getItem } = require('../db/client');
const { setAuthCookie, clearAuthCookie } = require('../middleware/auth');

async function authRoutes(fastify, options) {
  fastify.post('/login', async (request, reply) => {
    console.log('🔐 /auth/login called');
    console.log('📦 Request body:', request.body);
    
    const { idToken } = request.body;
    
    if (!idToken) {
      console.log('❌ No idToken in request body');
      return reply.status(400).send({ 
        error: 'ID token is required',
        code: 'MISSING_ID_TOKEN'
      });
    }

    try {
      console.log('🍪 Setting cookie with token length:', idToken.length);
      
      // Set secure HTTP-only cookie with the ID token
      setAuthCookie(reply, idToken);
      
      console.log('✅ Cookie should be set now');
      
      return { 
        success: true,
        message: 'Authentication successful'
      };
    } catch (err) {
      fastify.log.error({ err }, 'Login failed');
      return reply.status(500).send({ 
        error: 'Authentication failed',
        code: 'LOGIN_FAILED'
      });
    }
  });

  // Logout endpoint - clears auth cookie
  fastify.post('/logout', async (request, reply) => {
    clearAuthCookie(reply);
    
    return { 
      success: true,
      message: 'Logged out successfully'
    };
  });

  // Verify token and return user info
  fastify.get('/me', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const user = await getItem(process.env.USERS_TABLE, { id: request.user.id });
    
    if (!user) {
      return reply.status(404).send({ 
        error: 'User not found',
        needsOnboarding: true
      });
    }

    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      allergies: user.allergies,
      dietary_restrictions: user.dietary_restrictions,
      createdAt: user.createdAt,
      needsOnboarding: false
    };
  });

  // Check if user needs onboarding
  fastify.get('/status', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const user = await getItem(process.env.USERS_TABLE, { id: request.user.id });
    
    return { 
      exists: !!user,
      needsOnboarding: !user,
      userId: request.user.id
    };
  });
}

module.exports = authRoutes;