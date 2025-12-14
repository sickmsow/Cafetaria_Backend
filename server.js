require('dotenv').config();

// 2️⃣ VERIFY IT LOADED
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('🔧 Environment Variables:');
console.log('  COGNITO_REGION:', process.env.COGNITO_REGION);
console.log('  COGNITO_USER_POOL_ID:', process.env.COGNITO_USER_POOL_ID);
console.log('  COGNITO_CLIENT_ID:', process.env.COGNITO_CLIENT_ID);
console.log('  COGNITO_CLIENT_SECRET:', process.env.COGNITO_CLIENT_SECRET ? '✅ Set' : '❌ Missing');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

if (!process.env.COGNITO_REGION || !process.env.COGNITO_USER_POOL_ID || !process.env.COGNITO_CLIENT_ID) {
  console.error('❌ FATAL: Required Cognito environment variables are missing!');
  process.exit(1);
}

// 3️⃣ NOW IMPORT OTHER MODULES (they'll see the env vars)
const fastify = require('fastify')({ logger: true });
const fastifyCookie = require('@fastify/cookie');
const fastifyCors = require('@fastify/cors');
const { authenticateMiddleware } = require('./src/middleware/auth');

async function start() {
  try {
    // Register cookie plugin FIRST
    await fastify.register(fastifyCookie);
    
    // Then register CORS
    await fastify.register(fastifyCors, {
      origin: ['http://localhost:3000', 'http://localhost:5173'],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization']
    });

    // Debug hook
    fastify.addHook('onRequest', async (request, reply) => {
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('📨', request.method, request.url);
      console.log('🌐 Origin:', request.headers.origin);
      console.log('🍪 Cookie Header:', request.headers.cookie);
      console.log('🍪 Parsed Cookies:', request.cookies);
    });

    // Register authenticate decorator
    fastify.decorate('authenticate', authenticateMiddleware);

    // Register routes
    await fastify.register(require('./src/routes/auth'), { prefix: '/auth' });
    await fastify.register(require('./src/routes/onboarding'), { prefix: '/onboarding' });
    await fastify.register(require('./src/routes/profile'), { prefix: '/profile' });

    await fastify.listen({ 
      port: parseInt(process.env.PORT || '3001'),
      host: '0.0.0.0'
    });

    console.log(`🚀 Server running on http://localhost:${process.env.PORT || 3001}`);
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();