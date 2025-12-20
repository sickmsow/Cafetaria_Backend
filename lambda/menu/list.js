const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, QueryCommand } = require('@aws-sdk/lib-dynamodb');

const client = new DynamoDBClient({ region: process.env.COGNITO_REGION });
const docClient = DynamoDBDocumentClient.from(client);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Credentials': true,
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

exports.get = async (event) => {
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