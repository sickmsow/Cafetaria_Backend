require('dotenv').config();
const { getItem } = require('../../src/db/client');

/**
 * Check user authentication status
 * Supports two modes:
 * 1. Authenticated request (JWT via authorizer) - preferred
 * 2. Unauthenticated request (userId query parameter) - fallback
 */
exports.get = async (event) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': 'http://localhost:5173',
    'Access-Control-Allow-Credentials': 'true',
    'Content-Type': 'application/json'
  };

  try {
    let userId, email, isAuthenticated;

    // Try to get user info from authorizer context (authenticated request)
    if (event.requestContext?.authorizer?.userId) {
      userId = event.requestContext.authorizer.userId;
      email = event.requestContext.authorizer.email;
      isAuthenticated = true;
      console.log('Authenticated request - userId from JWT:', userId);
    } 
    // Fallback: get userId from query parameter (unauthenticated request)
    else if (event.queryStringParameters?.userId) {
      userId = event.queryStringParameters.userId;
      isAuthenticated = false;
      console.log('Unauthenticated request - userId from query:', userId);
    } 
    // No userId available
    else {
      console.log('No userId found in authorizer or query params');
      return {
        statusCode: 401,
        headers: corsHeaders,
        body: JSON.stringify({
          authenticated: false,
          exists: false,
          needsOnboarding: true,
          error: 'No authentication credentials provided'
        })
      };
    }

    console.log('Checking status for user:', userId);

    // Check if user exists in DynamoDB
    const user = await getItem(process.env.USERS_TABLE, { id: userId });

    console.log('User found:', !!user);
    console.log('User needsOnboarding field:', user?.needsOnboarding);

    // User doesn't exist - needs onboarding
    if (!user) {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          authenticated: isAuthenticated,
          exists: false,
          needsOnboarding: true,
          userId,
          email
        })
      };
    }

    // User exists - check needsOnboarding field
    // If the field doesn't exist or is true, needs onboarding
    // If the field is explicitly false, onboarding is complete
    const needsOnboarding = user.needsOnboarding !== false;

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        authenticated: isAuthenticated,
        exists: true,
        needsOnboarding: needsOnboarding,
        userId,
        email: email || user.email,
        user: {
          fullname: user.fullname,
          phone: user.phone,
          role: user.role,
          allergies: user.allergies,
          dietary_restrictions: user.dietary_restrictions
        }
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