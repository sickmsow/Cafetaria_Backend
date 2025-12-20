const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, GetCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');
const { v4: uuidv4 } = require('uuid');

const dynamoClient = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const ddb = DynamoDBDocumentClient.from(dynamoClient);
const ses = new SESClient({ region: process.env.AWS_REGION || 'us-east-1' });

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

// Helper function to get all users with email notifications enabled
async function getUsersForNotification() {
  try {
    const result = await ddb.send(new ScanCommand({
      TableName: process.env.USERS_TABLE,
      FilterExpression: 'attribute_exists(email) AND (attribute_not_exists(emailNotifications) OR emailNotifications = :true)',
      ExpressionAttributeValues: {
        ':true': true
      }
    }));
    return result.Items || [];
  } catch (err) {
    console.error('Error fetching users:', err);
    return [];
  }
}

// Helper function to get dish details
async function getDishDetails(dishIds) {
  const dishes = [];
  for (const dishId of dishIds) {
    try {
      const result = await ddb.send(new GetCommand({
        TableName: process.env.DISHES_TABLE,
        Key: { id: dishId }
      }));
      if (result.Item) {
        dishes.push(result.Item);
      }
    } catch (err) {
      console.error(`Error fetching dish ${dishId}:`, err);
    }
  }
  return dishes;
}

// Helper function to format menu email HTML
function formatMenuEmail(menu, dishes) {
  const categorizedDishes = dishes.reduce((acc, dish) => {
    if (!acc[dish.category]) {
      acc[dish.category] = [];
    }
    acc[dish.category].push(dish);
    return acc;
  }, {});

  let dishesHtml = '';
  for (const [category, items] of Object.entries(categorizedDishes)) {
    dishesHtml += `
      <div style="margin-bottom: 20px;">
        <h3 style="color: #2c3e50; text-transform: capitalize; border-bottom: 2px solid #3498db; padding-bottom: 5px;">
          ${category}
        </h3>
        <ul style="list-style: none; padding: 0;">
    `;
    
    items.forEach(dish => {
      const dietary = dish.dietary_restrictions && dish.dietary_restrictions.length > 0 
        ? `<span style="color: #27ae60; font-size: 12px;">(${dish.dietary_restrictions.join(', ')})</span>` 
        : '';
      const price = dish.price ? `<span style="color: #e67e22; font-weight: bold;">$${dish.price}</span>` : '';
      
      dishesHtml += `
        <li style="padding: 10px 0; border-bottom: 1px solid #ecf0f1;">
          <strong>${dish.name}</strong> ${dietary} ${price}
          ${dish.description ? `<br><span style="color: #7f8c8d; font-size: 14px;">${dish.description}</span>` : ''}
        </li>
      `;
    });
    
    dishesHtml += `
        </ul>
      </div>
    `;
  }

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 28px;">🍽️ Today's Menu</h1>
        <p style="color: #f0f0f0; margin: 10px 0 0 0; font-size: 16px;">${new Date(menu.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>
      
      <div style="background: white; padding: 30px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
        ${menu.description ? `<p style="background: #f8f9fa; padding: 15px; border-left: 4px solid #3498db; margin-bottom: 20px; font-style: italic;">${menu.description}</p>` : ''}
        
        ${dishesHtml}
        
        <div style="margin-top: 30px; padding-top: 20px; border-top: 2px solid #ecf0f1; text-align: center;">
          <p style="color: #7f8c8d; font-size: 14px;">
            Visit the cafeteria during serving hours: ${menu.servingHours || '11:30 AM - 2:00 PM'}
          </p>
        </div>
      </div>
      
      <div style="text-align: center; margin-top: 20px; color: #95a5a6; font-size: 12px;">
        <p>Cafeteria Management System</p>
      </div>
    </body>
    </html>
  `;
}

// Helper function to send email notifications
async function sendMenuNotifications(menu, dishes, users) {
  const emailHtml = formatMenuEmail(menu, dishes);
  const emailPromises = [];

  for (const user of users) {
    if (!user.email) continue;

    const params = {
      Source: process.env.SES_FROM_EMAIL || 'noreply@cafeteria.com',
      Destination: {
        ToAddresses: [user.email]
      },
      Message: {
        Subject: {
          Data: `🍽️ Today's Menu - ${new Date(menu.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
        },
        Body: {
          Html: {
            Data: emailHtml
          },
          Text: {
            Data: `Today's Menu\n\nCheck out today's delicious offerings at the cafeteria!\n\nDate: ${new Date(menu.date).toLocaleDateString()}\n\nDishes:\n${dishes.map(d => `- ${d.name} (${d.category})`).join('\n')}`
          }
        }
      }
    };

    emailPromises.push(
      ses.send(new SendEmailCommand(params))
        .then(() => ({ email: user.email, status: 'sent' }))
        .catch(err => {
          console.error(`Failed to send email to ${user.email}:`, err);
          return { email: user.email, status: 'failed', error: err.message };
        })
    );
  }

  return Promise.all(emailPromises);
}

exports.post = async (event) => {
  try {
    // Check if user is admin or cafeteria staff
    const userRole = event.requestContext.authorizer.role;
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
      date,
      dishIds,
      description,
      servingHours,
      sendNotifications
    } = body;

    // Validate required fields
    if (!date || !dishIds || !Array.isArray(dishIds) || dishIds.length === 0) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'Missing required fields: date (YYYY-MM-DD), dishIds (array)',
          code: 'VALIDATION_ERROR'
        })
      };
    }

    // Validate date format
    const menuDate = new Date(date);
    if (isNaN(menuDate.getTime())) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'Invalid date format. Use YYYY-MM-DD',
          code: 'VALIDATION_ERROR'
        })
      };
    }

    // Get dish details to validate they exist
    const dishes = await getDishDetails(dishIds);
    if (dishes.length !== dishIds.length) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'One or more dish IDs are invalid',
          code: 'INVALID_DISHES',
          requestedCount: dishIds.length,
          foundCount: dishes.length
        })
      };
    }

    // Create menu item
    const menuId = uuidv4();
    const menuItem = {
      id: menuId,
      date: date,
      dishIds: dishIds,
      description: description || null,
      servingHours: servingHours || '11:30 AM - 2:00 PM',
      createdBy: event.requestContext.authorizer.userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'active'
    };

    console.log('Creating menu for date:', date);

    // Save menu to DynamoDB
    await ddb.send(new PutCommand({
      TableName: process.env.MENUS_TABLE || 'Menus_Cafe',
      Item: menuItem
    }));

    console.log('✅ Menu saved to DynamoDB');

    // Send notifications if requested
    let notificationResults = null;
    if (sendNotifications !== false) {
      console.log('📧 Sending email notifications...');
      const users = await getUsersForNotification();
      notificationResults = await sendMenuNotifications(menuItem, dishes, users);
      console.log(`✅ Sent ${notificationResults.filter(r => r.status === 'sent').length}/${notificationResults.length} notifications`);
    }

    return {
      statusCode: 201,
      headers: corsHeaders,
      body: JSON.stringify({
        success: true,
        message: 'Menu created successfully',
        menu: {
          id: menuId,
          date: date,
          dishCount: dishes.length,
          dishes: dishes.map(d => ({
            id: d.id,
            name: d.name,
            category: d.category
          }))
        },
        notifications: notificationResults ? {
          sent: notificationResults.filter(r => r.status === 'sent').length,
          failed: notificationResults.filter(r => r.status === 'failed').length
        } : null
      })
    };

  } catch (err) {
    console.error('Create menu error:', err);

    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Failed to create menu',
        details: err.message
      })
    };
  }
};