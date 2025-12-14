// lambda/auth/status.js
require('dotenv').config();
const { getItem } = require('../../src/db/client');

/**
 * Check user authentication status
 * Auth is already validated by Lambda Authorizer
 */
exports.get = async (event) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': 'http://localhost:5173',
    'Access-Control-Allow-Credentials': 'true',
    'Content-Type': 'application/json'
  };

  try {
    // Log the entire event for debugging
    console.log('Status endpoint called');
    console.log('Event keys:', Object.keys(event));
    console.log('RequestContext:', JSON.stringify(event.requestContext, null, 2));
    console.log('Authorizer context:', JSON.stringify(event.requestContext?.authorizer, null, 2));

    // Get user info from authorizer context
    const userId = event.requestContext?.authorizer?.userId;
    const email = event.requestContext?.authorizer?.email;

    if (!userId) {
      console.error('No userId found in authorizer context');
      return {
        statusCode: 500,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'Authorizer context missing',
          debug: {
            hasRequestContext: !!event.requestContext,
            hasAuthorizer: !!event.requestContext?.authorizer,
            authorizerKeys: event.requestContext?.authorizer ? Object.keys(event.requestContext.authorizer) : []
          }
        })
      };
    }

    console.log('Checking status for user:', userId);

    // Check if user exists in DynamoDB
    const user = await getItem(process.env.USERS_TABLE, { id: userId });

    console.log('User found:', !!user);

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        authenticated: true,
        exists: !!user,
        needsOnboarding: !user,
        userId,
        email
      })
    };

  } catch (err) {
    console.error('Status check failed:', err);
    console.error('Error stack:', err.stack);

    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Internal server error',
        message: err.message
      })
    };
  }
};