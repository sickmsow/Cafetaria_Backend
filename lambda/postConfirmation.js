/**
 * Cognito Post Confirmation Lambda Trigger
 * 
 * This function automatically creates a user record in DynamoDB
 * when a user successfully signs up through Cognito.
 * 
 * Setup Instructions:
 * 1. Create this Lambda function in AWS
 * 2. Give it permissions to write to DynamoDB (Users table)
 * 3. Attach it to your Cognito User Pool as a Post Confirmation trigger
 * 4. Set environment variables: USERS_TABLE, AWS_REGION
 */

const AWS = require('aws-sdk');
const ddb = new AWS.DynamoDB.DocumentClient();

const { 
  role_options, 
  allergies_options, 
  dietary_restrictions_options,
  phoneRegex 
} = require('../config');

exports.handler = async (event) => {
  console.log('Post Confirmation Trigger:', JSON.stringify(event, null, 2));

  // Extract user attributes from Cognito event
  const { sub, email, phone_number } = event.request.userAttributes;

  // Create basic user record
  const userItem = {
    id: sub,
    email: email,
    phone: phone_number || null,
    role: role_options, // Default role
    allergies: [],
    dietary_restrictions: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    onboarding_completed: false // User still needs to complete onboarding
  };

  try {
    await ddb.put({
      TableName: process.env.USERS_TABLE,
      Item: userItem,
      ConditionExpression: 'attribute_not_exists(id)'
    }).promise();

    console.log('User record created successfully:', sub);
  } catch (err) {
    if (err.code === 'ConditionalCheckFailedException') {
      console.log('User record already exists:', sub);
    } else {
      console.error('Error creating user record:', err);
      // Don't throw - we don't want to block user signup
      // The user can complete onboarding later through the API
    }
  }

  // Return event to Cognito
  return event;
};