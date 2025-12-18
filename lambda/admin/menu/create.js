// lambda/admin/menu/create.js
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');
const { EventBridgeClient, PutEventsCommand } = require('@aws-sdk/client-eventbridge');
const { v4: uuidv4 } = require('uuid');

const client = new DynamoDBClient({ region: process.env.COGNITO_REGION });
const docClient = DynamoDBDocumentClient.from(client);
const eventBridge = new EventBridgeClient({ region: process.env.COGNITO_REGION });

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Credentials': true,
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

exports.post = async (event) => {
  try {
    // Check if user is admin
    const userRole = event.requestContext.authorizer.role || 'student';
    if (userRole !== 'admin' && userRole !== 'cafeteria_staff') {
      return {
        statusCode: 403,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: 'Access denied. Admin or cafeteria staff role required.',
          code: 'FORBIDDEN'
        })
      };
    }

    const body = JSON.parse(event.body || '{}');
    const { 
      title, 
      description, 
      items, 
      date, 
      mealType, 
      price,
      status = 'draft',
      allergenInfo = [],
      nutritionInfo = {}
    } = body;

    // Validation
    if (!title || !date || !items || items.length === 0) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: 'Missing required fields: title, date, items',
          code: 'VALIDATION_ERROR'
        })
      };
    }

    // Validate date format (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: 'Invalid date format. Use YYYY-MM-DD',
          code: 'INVALID_DATE'
        })
      };
    }

    // Validate meal type
    const validMealTypes = ['breakfast', 'lunch', 'dinner', 'snack'];
    if (mealType && !validMealTypes.includes(mealType)) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: `Invalid meal type. Must be one of: ${validMealTypes.join(', ')}`,
          code: 'INVALID_MEAL_TYPE'
        })
      };
    }

    const menuId = uuidv4();
    const now = new Date().toISOString();

    const menuItem = {
      id: menuId,
      title,
      description: description || '',
      items,
      date,
      mealType: mealType || 'lunch',
      price: price || 0,
      status,
      allergenInfo,
      nutritionInfo,
      votes: {
        positive: 0,
        negative: 0,
        total: 0
      },
      createdBy: event.requestContext.authorizer.userId,
      createdAt: now,
      updatedAt: now
    };

    // Save to DynamoDB
    await docClient.send(new PutCommand({
      TableName: process.env.MENUS_TABLE,
      Item: menuItem
    }));

    // If status is 'published', send EventBridge event
    if (status === 'published') {
      await eventBridge.send(new PutEventsCommand({
        Entries: [{
          Source: 'cafetaria.admin',
          DetailType: 'MenuPublished',
          Detail: JSON.stringify({
            menuId,
            title,
            date,
            mealType,
            createdBy: event.requestContext.authorizer.userId
          }),
          EventBusName: 'default'
        }]
      }));
    }

    return {
      statusCode: 201,
      headers: corsHeaders,
      body: JSON.stringify({ 
        success: true,
        message: 'Menu created successfully',
        menu: menuItem
      })
    };

  } catch (error) {
    console.error('Error creating menu:', error);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ 
        error: 'Failed to create menu',
        details: error.message
      })
    };
  }
};