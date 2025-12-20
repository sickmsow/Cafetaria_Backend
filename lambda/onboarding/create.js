// lambda/onboarding/create.js
require('dotenv').config();

const { putItem } = require('../../src/db/client');
const { 
  role_options, 
  allergies_options, 
  dietary_restrictions_options,
  phoneRegex 
} = require('../../config/index');  

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

exports.post = async (event) => {
  try {
    // User info from authorizer
    const userId = event.requestContext.authorizer.userId;
    const email = event.requestContext.authorizer.email;

    const body = JSON.parse(event.body || '{}');
    const { fullname, phone, role, allergies, dietary_restrictions } = body;

    // Validate phone if provided
    if (phone && !phoneRegex.test(phone)) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: 'Invalid phone format. Use E.164 format (e.g., +14155552671)',
          code: 'INVALID_PHONE'
        })
      };
    }

    // Require phone if configured
    if (process.env.REQUIRE_PHONE === 'true' && !phone) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: 'Phone number is required',
          code: 'PHONE_REQUIRED'
        })
      };
    }

    // Validate role
    if (role && !role_options.includes(role)) {
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: `Invalid role. Must be one of: ${role_options.join(', ')}`,
          code: 'INVALID_ROLE'
        })
      };
    }

    // Validate allergies
    if (allergies) {
      const invalidAllergies = allergies.filter(a => !allergies_options.includes(a));
      if (invalidAllergies.length > 0) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({ 
            error: `Invalid allergies: ${invalidAllergies.join(', ')}`,
            code: 'INVALID_ALLERGIES'
          })
        };
      }
    }

    // Validate dietary restrictions
    if (dietary_restrictions) {
      const invalid = dietary_restrictions.filter(d => !dietary_restrictions_options.includes(d));
      if (invalid.length > 0) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({ 
            error: `Invalid dietary restrictions: ${invalid.join(', ')}`,
            code: 'INVALID_DIETARY_RESTRICTIONS'
          })
        };
      }
    }

    // Create user record with needsOnboarding set to false
    const userItem = {
      id: userId,
      email: email,
      fullname: fullname || null,
      phone: phone || null,
      role: role || 'student',
      allergies: allergies || [],
      dietary_restrictions: dietary_restrictions || [],
      needsOnboarding: false, // ✅ Onboarding is now complete
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await putItem(
        process.env.USERS_TABLE,
        userItem,
        'attribute_not_exists(id)' // Prevent duplicate creation
      );

      return {
        statusCode: 201,
        headers: corsHeaders,
        body: JSON.stringify({ 
          success: true, 
          message: 'User onboarded successfully',
          user: userItem
        })
      };

    } catch (err) {
      if (err.code === 'ConditionalCheckFailedException') {
        return {
          statusCode: 409,
          headers: corsHeaders,
          body: JSON.stringify({ 
            error: 'User already exists. Use PUT /user/profile to update.',
            code: 'USER_ALREADY_EXISTS'
          })
        };
      }
      
      console.error('Failed to create user:', err);
      
      return {
        statusCode: 500,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: 'Failed to create user profile',
          details: err.message
        })
      };
    }

  } catch (err) {
    console.error('Onboarding error:', err);
    
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({ 
        error: 'Internal server error',
        details: err.message
      })
    };
  }
};