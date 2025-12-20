// lambda/user/profileput.js
require('dotenv').config();
const { updateItem } = require('../../src/db/client');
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

exports.put = async (event) => {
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

    // Build update expression
    const updates = {};
    if (fullname !== undefined) updates.fullname = fullname;
    if (phone !== undefined) updates.phone = phone;
    if (role !== undefined) updates.role = role;
    if (allergies !== undefined) updates.allergies = allergies;
    if (dietary_restrictions !== undefined) updates.dietary_restrictions = dietary_restrictions;
    
    // Always set needsOnboarding to false when profile is updated
    updates.needsOnboarding = false;
    updates.updatedAt = new Date().toISOString();

    try {
      const updatedUser = await updateItem(
        process.env.USERS_TABLE,
        { id: userId },
        updates
      );

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ 
          success: true, 
          message: 'Profile updated successfully',
          user: updatedUser
        })
      };

    } catch (err) {
      console.error('Failed to update user:', err);
      
      return {
        statusCode: 500,
        headers: corsHeaders,
        body: JSON.stringify({ 
          error: 'Failed to update user profile',
          details: err.message
        })
      };
    }

  } catch (err) {
    console.error('Profile update error:', err);
    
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