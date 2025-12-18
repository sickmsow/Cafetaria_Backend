// lambda/notifications/event-handler.js
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');
const { v4: uuidv4 } = require('uuid');

const client = new DynamoDBClient({ region: process.env.COGNITO_REGION });
const docClient = DynamoDBDocumentClient.from(client);
const snsClient = new SNSClient({ region: process.env.COGNITO_REGION });

exports.handler = async (event) => {
  console.log('Received EventBridge event:', JSON.stringify(event, null, 2));

  try {
    const eventType = event['detail-type'];
    const detail = event.detail;

    let notification;

    switch (eventType) {
      case 'MenuPublished':
        notification = {
          title: '📋 New Menu Available!',
          message: `Check out today's menu: ${detail.title}`,
          type: 'menu_published',
          priority: 'normal',
          targetRole: 'student',
          menuDetails: {
            menuId: detail.menuId,
            title: detail.title,
            date: detail.date,
            mealType: detail.mealType
          }
        };
        break;

      case 'LunchReady':
        notification = {
          title: '🍽️ Lunch is Ready!',
          message: detail.message || 'Your meal is ready for pickup!',
          type: 'lunch_ready',
          priority: 'high',
          targetRole: 'student',
          menuDetails: detail.menuDetails
        };
        break;

      case 'SpecialAnnouncement':
        notification = {
          title: detail.title || '📢 Special Announcement',
          message: detail.message,
          type: 'announcement',
          priority: detail.priority || 'high',
          targetRole: detail.targetRole || 'all'
        };
        break;

      default:
        console.log('Unknown event type:', eventType);
        return { statusCode: 200, body: 'Event type not handled' };
    }

    // Get target users
    const targetRole = notification.targetRole || 'all';
    let users = [];

    if (targetRole === 'all') {
      const result = await docClient.send(new ScanCommand({
        TableName: process.env.USERS_TABLE,
        ProjectionExpression: 'id, email, fullname, #role',
        ExpressionAttributeNames: {
          '#role': 'role'
        }
      }));
      users = result.Items || [];
    } else {
      const result = await docClient.send(new ScanCommand({
        TableName: process.env.USERS_TABLE,
        FilterExpression: '#role = :role',
        ExpressionAttributeNames: {
          '#role': 'role'
        },
        ExpressionAttributeValues: {
          ':role': targetRole
        },
        ProjectionExpression: 'id, email, fullname'
      }));
      users = result.Items || [];
    }

    console.log(`Processing notification for ${users.length} users`);

    // Store notification for each user
    const notificationPromises = users.map(user => {
      const userNotification = {
        id: uuidv4(),
        userId: user.id,
        title: notification.title,
        message: notification.message,
        type: notification.type,
        priority: notification.priority,
        read: false,
        menuDetails: notification.menuDetails || null,
        createdAt: new Date().toISOString()
      };

      return docClient.send(new PutCommand({
        TableName: process.env.NOTIFICATIONS_TABLE,
        Item: userNotification
      }));
    });

    await Promise.all(notificationPromises);

    console.log(`Successfully stored ${users.length} notifications`);

    // Optionally send via SNS as well for real-time delivery
    if (notification.priority === 'high') {
      await snsClient.send(new PublishCommand({
        TopicArn: process.env.SNS_TOPIC_ARN,
        Message: JSON.stringify({
          ...notification,
          sentAt: new Date().toISOString()
        }),
        Subject: notification.title,
        MessageAttributes: {
          type: {
            DataType: 'String',
            StringValue: notification.type
          },
          priority: {
            DataType: 'String',
            StringValue: notification.priority
          }
        }
      }));
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ 
        message: 'Event processed successfully',
        eventType,
        notificationsCreated: users.length
      })
    };

  } catch (error) {
    console.error('Error handling EventBridge event:', error);
    throw error;
  }
};