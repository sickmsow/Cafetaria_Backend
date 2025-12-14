// lambda/user/profile.js
require('dotenv').config();
const { getItem, putItem } = require('../../src/db/client');

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
  'Content-Type': 'application/json'
};

// GET /user/profile
exports.get = async (event) => {
  try {
    const userId = event.requestContext.authorizer.userId;

    const user = await getItem(process.env.USERS_TABLE, { id: userId });

    if (!user) {
      return {
        statusCode: 404,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'User not found',
          needsOnboarding: true
        })
      };
    }

    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({
        id: user.id,
        email: user.email,
        fullname: user.fullname,
        role: user.role,
        phone: user.phone,
        allergies: user.allergies,
        dietary_restrictions: user.dietary_restrictions,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      })
    };

  } catch (err) {
    console.error('Get profile failed:', err);

    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Failed to get profile',
        details: err.message
      })
    };
  }
};

