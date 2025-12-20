const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');

const client = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const ddb = DynamoDBDocumentClient.from(client);

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

exports.post = async (event) => {
  try {
    const body = JSON.parse(event.body || '{}');
    const {
      name,
      category,
      description,
      price,
      calories,
      dietary_restrictions,
      allergens,
      available
    } = body;

    // Only require name and category
    if (!name || !category) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'Missing required fields: name, category',
          code: 'VALIDATION_ERROR'
        })
      };
    }

    // Create dish item
    const dishId = uuidv4();
    const dishItem = {
      id: dishId,
      name: name,
      category: category,
      description: description || null,
      price: price || null,
      calories: calories || null,
      dietary_restrictions: dietary_restrictions || [],
      allergens: allergens || [],
      available: available !== false, // default to true
      createdBy: event.requestContext.authorizer.userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'published'
    };

    console.log('Creating dish:', dishId);

    // Save to DynamoDB
    await ddb.send(new PutCommand({
      TableName: process.env.DISHES_TABLE,
      Item: dishItem
    }));

    console.log('✅ Dish saved to DynamoDB');

    return {
      statusCode: 201,
      headers: corsHeaders,
      body: JSON.stringify({
        success: true,
        message: 'Dish created successfully',
        dish: {
          id: dishId,
          name: name,
          category: category,
          dietary_restrictions: dietary_restrictions || [],
          allergens: allergens || []
        }
      })
    };

  } catch (err) {
    console.error('Create dish error:', err);

    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Failed to create dish',
        details: err.message
      })
    };
  }
};
