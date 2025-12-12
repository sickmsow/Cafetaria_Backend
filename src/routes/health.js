async function healthRoutes(fastify, options) {
  // Simple health check
  fastify.get('/', async (request, reply) => {
    return { 
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    };
  });

  // Detailed health check
  fastify.get('/detailed', async (request, reply) => {
    const { ddb } = require('../db/client');
    
    const checks = {
      server: 'ok',
      database: 'unknown',
      timestamp: new Date().toISOString()
    };

    // Test DynamoDB connection
    try {
      await ddb.get({
        TableName: process.env.USERS_TABLE,
        Key: { id: 'health-check-test' }
      }).promise();
      checks.database = 'ok';
    } catch (err) {
      checks.database = 'error';
      checks.databaseError = err.message;
    }

    const allOk = Object.values(checks).every(v => v === 'ok' || typeof v === 'string');
    
    return reply
      .status(allOk ? 200 : 503)
      .send(checks);
  });
}

module.exports = healthRoutes;