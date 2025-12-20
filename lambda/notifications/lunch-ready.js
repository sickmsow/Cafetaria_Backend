const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');

const client = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const ddb = DynamoDBDocumentClient.from(client);
const ses = new SESClient({ region: process.env.AWS_REGION || 'us-east-1' });
const sns = new SNSClient({ region: process.env.AWS_REGION || 'us-east-1' });

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

exports.post = async (event) => {
  try {
    // Check if user is admin
   

    const body = JSON.parse(event.body || '{}');
    const { message, notificationType } = body;

    // Validate notification type
    if (!notificationType || !['email', 'sms', 'both'].includes(notificationType)) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: 'Invalid notificationType. Must be: email, sms, or both',
          code: 'INVALID_NOTIFICATION_TYPE'
        })
      };
    }

    const customMessage = message || 'Lunch is ready! 🍽️';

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

    let emailResults = { success: 0, failed: 0 };
    let smsResults = { success: 0, failed: 0 };

    // Send Email Notifications
    if (notificationType === 'email' || notificationType === 'both') {
      const emailPromises = students
        .filter(student => student.email)
        .map(student => sendLunchEmail(student.email, customMessage));

      const results = await Promise.allSettled(emailPromises);
      emailResults.success = results.filter(r => r.status === 'fulfilled').length;
      emailResults.failed = results.filter(r => r.status === 'rejected').length;
    }

    // Send SMS Notifications
    if (notificationType === 'sms' || notificationType === 'both') {
      const smsPromises = students
        .filter(student => student.phone)
        .map(student => sendLunchSMS(student.phone, customMessage));

      const results = await Promise.allSettled(smsPromises);
      smsResults.success = results.filter(r => r.status === 'fulfilled').length;
      smsResults.failed = results.filter(r => r.status === 'rejected').length;
    }

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({ 
        success: true,
        message: 'Lunch ready notifications sent',
        results: {
          totalStudents: students.length,
          email: notificationType === 'email' || notificationType === 'both' ? emailResults : null,
          sms: notificationType === 'sms' || notificationType === 'both' ? smsResults : null
        }
      })
    };

  } catch (err) {
    console.error('Lunch ready notification error:', err);
    
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ 
        error: 'Failed to send notifications',
        details: err.message
      })
    };
  }
};

async function sendLunchEmail(email, message) {
  const emailParams = {
    Source: process.env.SES_SENDER_EMAIL,
    Destination: {
      ToAddresses: [email]
    },
    Message: {
      Subject: {
        Data: '🍽️ Lunch is Ready!',
        Charset: 'UTF-8'
      },
      Body: {
        Text: {
          Data: `${message}

Come to the cafeteria to enjoy your meal!

---
Cafeteria Management System`,
          Charset: 'UTF-8'
        },
        Html: {
          Data: `
            <html>
              <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; text-align: center; border-radius: 10px;">
                  <h1 style="color: white; margin: 0; font-size: 32px;">🍽️ Lunch is Ready!</h1>
                </div>
                <div style="padding: 20px;">
                  <p style="font-size: 18px; color: #333;">${message}</p>
                  <p style="margin-top: 20px;">Come to the cafeteria to enjoy your meal!</p>
                  <div style="text-align: center; margin-top: 30px;">
                    <div style="display: inline-block; padding: 15px 30px; background-color: #4CAF50; color: white; border-radius: 5px; font-weight: bold;">
                      See you soon! 👋
                    </div>
                  </div>
                </div>
                <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;">
                <p style="color: #888; font-size: 12px; text-align: center;">Cafeteria Management System</p>
              </body>
            </html>
          `,
          Charset: 'UTF-8'
        }
      }
    }
  };

  return ses.send(new SendEmailCommand(emailParams));
}

async function sendLunchSMS(phoneNumber, message) {
  const smsParams = {
    Message: `🍽️ ${message}\n\nCome to the cafeteria now!\n- Cafeteria Team`,
    PhoneNumber: phoneNumber,
    MessageAttributes: {
      'AWS.SNS.SMS.SMSType': {
        DataType: 'String',
        StringValue: 'Transactional'
      }
    }
  };

  return sns.send(new PublishCommand(smsParams));
}