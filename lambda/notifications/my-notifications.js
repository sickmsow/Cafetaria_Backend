// lambda/notifications/my-notifications.js - Get User's Notifications
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, QueryCommand, UpdateCommand } = require('@aws-sdk/lib-dynamodb');

const client = new DynamoDBClient({ region: process.env.COGNITO_REGION });
const docClient = DynamoDBDocumentClient.from(client);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Credentials': true,
  'Content-Type': 'application/json'
};

exports.get = async (event) => {
  try {
    const userId = event.requestContext.authorizer.userId;
    const queryParams = event.queryStringParameters || {};
    const limit = parseInt(queryParams.limit) || 20;
    const unreadOnly = queryParams.unreadOnly === 'true';
    const markAsRead = queryParams.markAsRead === 'true';

    // Get user's notifications
    const params = {
      TableName: process.env.NOTIFICATIONS_TABLE,
      IndexName: 'userId-createdAt-index',
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: {
        ':userId': userId
      },
      Limit: limit,
      ScanIndexForward: false // Most recent first
    };

    // Add filter for unread only
    if (unreadOnly) {
      params.FilterExpression = '#read = :read';
      params.ExpressionAttributeNames = { '#read': 'read' };
      params.ExpressionAttributeValues[':read'] = false;
    }

    const result = await docClient.send(new QueryCommand(params));
    const notifications = result.Items || [];

    // Mark as read if requested
    if (markAsRead && notifications.length > 0) {
      const updatePromises = notifications
        .filter(n => !n.read)
        .map(notification => 
          docClient.send(new UpdateCommand({
            TableName: process.env.NOTIFICATIONS_TABLE,
            Key: { id: notification.id },
            UpdateExpression: 'SET #read = :read, readAt = :readAt',
            ExpressionAttributeNames: {
              '#read': 'read'
            },
            ExpressionAttributeValues: {
              ':read': true,
              ':readAt': new Date().toISOString()
            }
          }))
        );

      await Promise.all(updatePromises);

      // Update read status in response
      notifications.forEach(n => {
        if (!n.read) {
          n.read = true;
          n.readAt = new Date().toISOString();
        }
      });
    }

    // Count unread notifications
    const unreadCount = notifications.filter(n => !n.read).length;

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({ 
        success: true,
        notifications,
        count: notifications.length,
        unreadCount
      })
    };

  } catch (error) {
    console.error('Error getting user notifications:', error);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ 
        error: 'Failed to get user notifications',
        details: error.message
      })
    };
  }
};