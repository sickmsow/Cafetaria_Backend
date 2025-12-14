// lambda/authorizer.js
const { CognitoJwtVerifier } = require('aws-jwt-verify');

// Create verifier outside handler for reuse (Lambda container reuse)
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse: 'access',
  clientId: process.env.COGNITO_CLIENT_ID,
});

/**
 * Lambda Authorizer for API Gateway
 * Validates Cognito JWT tokens and returns an IAM policy
 */
exports.handler = async (event) => {
  console.log('Authorizer invoked:', {
    methodArn: event.methodArn,
    hasToken: !!event.authorizationToken
  });

  // Extract token from "Bearer <token>"
  const token = event.authorizationToken?.replace('Bearer ', '');

  if (!token) {
    console.log('No token provided');
    throw new Error('Unauthorized'); // Returns 401
  }

  try {
    // Verify JWT with Cognito
    const payload = await verifier.verify(token);
    
    console.log('Token verified successfully:', {
      sub: payload.sub,
      email: payload.email
    });

    // Generate IAM policy
    const policy = generatePolicy(payload.sub, 'Allow', event.methodArn, payload);
    
    console.log('Generated policy for user:', payload.sub);
    
    return policy;

  } catch (error) {
    console.error('Token verification failed:', error.message);
    throw new Error('Unauthorized'); // Returns 401
  }
};

/**
 * Generate IAM policy for API Gateway
 */
function generatePolicy(principalId, effect, resource, payload) {
  const authResponse = {
    principalId: principalId
  };

  if (effect && resource) {
    // Allow access to all methods/resources in this API
    // Replace specific method with wildcard
    const resourceArn = resource.split('/').slice(0, 2).join('/') + '/*';
    
    authResponse.policyDocument = {
      Version: '2012-10-17',
      Statement: [
        {
          Action: 'execute-api:Invoke',
          Effect: effect,
          Resource: resourceArn
        }
      ]
    };
  }

  // Add user context - Available in your Lambda as event.requestContext.authorizer
  authResponse.context = {
    userId: payload.sub,
    email: payload.email || '',
    username: payload.username || payload['cognito:username'] || '',
    // Add any other claims you need
  };

  return authResponse;
}