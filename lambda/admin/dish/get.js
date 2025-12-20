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
    const dishId = event.pathParameters?.id;
    if (!dishId) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'Dish ID is required',
          code: 'VALIDATION_ERROR'
        })
      };
    }

    // Get dish by ID
    const result = await ddb.send(new GetCommand({
      TableName: process.env.DISHES_TABLE,
      Key: { id: dishId }
    }));

    if (!result.Item) {
      return {
        statusCode: 404,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'Dish not found',
          dishId: dishId,
          code: 'DISH_NOT_FOUND'
        })
      };
    }

    // Return the dish
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        success: true,
        dish: result.Item
      })
    };

  } catch (err) {
    console.error('Get dish error:', err);

    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Failed to retrieve dish',
        details: err.message
      })
    };
  }
};
