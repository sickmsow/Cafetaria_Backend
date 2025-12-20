// ===== LAMBDA: alert-lunch-ready.post =====
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');

const dynamoClient = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const ddb = DynamoDBDocumentClient.from(dynamoClient);
const ses = new SESClient({ region: process.env.AWS_REGION || 'us-east-1' });

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Credentials': 'true',
  'Content-Type': 'application/json'
};

const sendLunchEmail = async (toEmail, message) => {
  const params = {
    Source: process.env.SES_FROM_EMAIL || 'noreply@cafeteria.com',
    Destination: {
      ToAddresses: [toEmail]
    },
    Message: {
      Subject: { Data: 'Lunch is Ready! 🍽️' },
      Body: {
        Html: { Data: `<h2>Lunch is Ready!</h2><p>${message}</p><p>Come to the cafeteria now!</p>` },
        Text: { Data: `${message}\n\nCome to the cafeteria now!` }
      }
    }
  };

  return ses.send(new SendEmailCommand(params));
};

exports.post = async (event) => {
  try {
    // Parse the request body
    let body = {};
    if (event.body) {
      body = JSON.parse(event.body);
    }
    
    const message = body.message || 'Lunch is ready! Come to the cafeteria now! 🍽️';
    
    console.log('Sending lunch alert with message:', message);
    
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
    console.log(`Found ${students.length} students`);
    
    const studentsWithEmail = students.filter(student => student.email);
    console.log(`${studentsWithEmail.length} students have email addresses`);

    if (studentsWithEmail.length === 0) {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          message: 'No students with email found',
          emailsSent: 0,
          emailsFailed: 0,
          totalStudents: students.length
        })
      };
    }

    // Send emails to all students
    const emailPromises = studentsWithEmail.map(student => 
      sendLunchEmail(student.email, message)
        .then(() => ({ success: true, email: student.email }))
        .catch(err => {
          console.error(`Failed to send email to ${student.email}:`, err);
          return { success: false, email: student.email, error: err.message };
        })
    );
    
    const results = await Promise.all(emailPromises);

    const successCount = results.filter(r => r.success).length;
    const failedCount = results.filter(r => !r.success).length;

    console.log(`Email results: ${successCount} sent, ${failedCount} failed`);

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        success: true,
        message: 'Lunch ready alert sent',
        emailsSent: successCount,
        emailsFailed: failedCount,
        totalStudents: students.length
      })
    };
  } catch (error) {
    console.error('Error sending lunch ready alert:', error);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Failed to send lunch ready alert',
        details: error.message
      })
    };
  }
};

