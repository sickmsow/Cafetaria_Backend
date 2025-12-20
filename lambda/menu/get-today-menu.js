const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, ScanCommand, GetCommand } = require('@aws-sdk/lib-dynamodb');
const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');

const dynamoClient = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const ddb = DynamoDBDocumentClient.from(dynamoClient);
const ses = new SESClient({ region: process.env.AWS_REGION || 'us-east-1' });

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

const sendMenuEmail = async (toEmail, menuData, description) => {
  const params = {
    Source: process.env.SES_FROM_EMAIL || 'noreply@cafeteria.com',
    Destination: {
      ToAddresses: [toEmail]
    },
    Message: {
      Subject: { Data: `Today's Menu - ${menuData.date}` },
      Body: {
        Html: { Data: `<h2>Today's Menu</h2><p><strong>${description}</strong></p><p>Date: ${menuData.date}</p><p>Serving Hours: ${menuData.servingHours}</p>` },
        Text: { Data: `Today's Menu\n\n${description}\n\nDate: ${menuData.date}\nServing Hours: ${menuData.servingHours}` }
      }
    }
  };

  return ses.send(new SendEmailCommand(params));
};

exports.post = async (event) => {
  try {
    const body = JSON.parse(event.body || '{}');
    const { description } = body;

    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format

    // Scan menu table for today's date
    const result = await ddb.send(new ScanCommand({
      TableName: process.env.MENUS_TABLE,
      FilterExpression: '#date = :date AND #status = :active',
      ExpressionAttributeNames: {
        '#date': 'date',
        '#status': 'status'
      },
      ExpressionAttributeValues: {
        ':date': today,
        ':active': 'active'
      }
    }));

    if (!result.Items || result.Items.length === 0) {
      return {
        statusCode: 404,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'No menu available for today',
          date: today
        })
      };
    }

    const menu = result.Items[0];

    // Get all students
    const studentsResult = await ddb.send(new ScanCommand({
      TableName: process.env.USERS_TABLE,
      FilterExpression: '#role = :student',
      ExpressionAttributeNames: {
        '#role': 'role'
      },
      ExpressionAttributeValues: {
        ':student': 'student'
      }
    }));

    const students = studentsResult.Items || [];
    const studentsWithEmail = students.filter(student => student.email);

    // Send emails to all students
    const emailPromises = studentsWithEmail.map(student => 
      sendMenuEmail(student.email, menu, description || 'Check out today\'s delicious menu!')
    );
    const emailResults = await Promise.allSettled(emailPromises);

    const successCount = emailResults.filter(r => r.status === 'fulfilled').length;
    const failedCount = emailResults.filter(r => r.status === 'rejected').length;

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        success: true,
        description: description || 'Check out today\'s delicious menu!',
        emailsSent: successCount,
        emailsFailed: failedCount
      })
    };
  } catch (error) {
    console.error('Error fetching and notifying menu:', error);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Failed to fetch and send menu',
        details: error.message
      })
    };
  }
};
