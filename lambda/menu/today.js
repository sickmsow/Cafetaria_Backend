// lambda/menu/today.js - Get Today's Menu
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, QueryCommand } = require('@aws-sdk/lib-dynamodb');

const client = new DynamoDBClient({ region: process.env.COGNITO_REGION });
const docClient = DynamoDBDocumentClient.from(client);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Credentials': true,
  'Content-Type': 'application/json'
};

exports.get = async (event) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    
    const result = await docClient.send(new QueryCommand({
      TableName: process.env.MENUS_TABLE,
      IndexName: 'date-index',
      KeyConditionExpression: '#date = :today',
      FilterExpression: '#status = :status',
      ExpressionAttributeNames: {
        '#date': 'date',
        '#status': 'status'
      },
      ExpressionAttributeValues: {
        ':today': today,
        ':status': 'published'
      }
    }));

    if (!result.Items || result.Items.length === 0) {
      return {
        statusCode: 404,
        headers: corsHeaders,
        body: JSON.stringify({ 
          message: 'No menu available for today',
          date: today
        })
      };
    }

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({ 
        success: true,
        menu: result.Items[0]
      })
    };

  } catch (error) {
    console.error('Error getting today\'s menu:', error);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ 
        error: 'Failed to get today\'s menu',
        details: error.message
      })
    };
  }
};

// ==========================================
// lambda/menu/list.js - List All Menus
// ==========================================
exports.list = async (event) => {
  try {
    const queryParams = event.queryStringParameters || {};
    const status = queryParams.status || 'published';
    const limit = parseInt(queryParams.limit) || 10;

    const result = await docClient.send(new QueryCommand({
      TableName: process.env.MENUS_TABLE,
      IndexName: 'status-index',
      KeyConditionExpression: '#status = :status',
      ExpressionAttributeNames: {
        '#status': 'status'
      },
      ExpressionAttributeValues: {
        ':status': status
      },
      Limit: limit,
      ScanIndexForward: false // Most recent first
    }));

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({ 
        success: true,
        menus: result.Items || [],
        count: result.Items?.length || 0
      })
    };

  } catch (error) {
    console.error('Error listing menus:', error);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ 
        error: 'Failed to list menus',
        details: error.message
      })
    };
  }
};