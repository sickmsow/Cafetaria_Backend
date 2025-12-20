const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, GetCommand } = require('@aws-sdk/lib-dynamodb');

const client = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const ddb = DynamoDBDocumentClient.from(client);

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

exports.get = async (event) => {
  try {
    // Extract user ID from the request context (set by your authorizer)
    const userId = event.requestContext.authorizer.userId;
    if (!userId) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'User ID is required',
          code: 'VALIDATION_ERROR'
        })
      };
    }

    // Get user from the database
    const result = await ddb.send(new GetCommand({
      TableName: process.env.USERS_TABLE,
      Key: { id: userId }
    }));

    if (!result.Item) {
      return {
        statusCode: 404,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'User not found',
          userId: userId,
          code: 'USER_NOT_FOUND'
        })
      };
    }

    const user = result.Item;

    // Return the user's role
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        success: true,
        userId: userId,
        role: user.role,
        email: user.email
      })
    };

  } catch (err) {
    console.error('Check user role error:', err);

    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Failed to check user role',
        details: err.message
      })
    };
  }
};
