const { getItem, updateItem, deleteItem } = require('../db/client');
const { 
  role_options, 
  allergies_options, 
  dietary_restrictions_options,
  phoneRegex 
} = require('../config');
const { clearAuthCookie } = require('../middleware/auth');

async function profileRoutes(fastify, options) {
  // Get user profile
  fastify.get('/', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const user = await getItem(process.env.USERS_TABLE, { id: request.user.id });
    
    if (!user) {
      return reply.status(404).send({ 
        error: 'User profile not found. Please complete onboarding.',
        code: 'PROFILE_NOT_FOUND'
      });
    }

    return user;
  });

  // Update user profile
  fastify.patch('/', {
    preHandler: [fastify.authenticate],
    schema: {
      body: {
        type: 'object',
        properties: {
          phone: { type: 'string' },
          role: { type: 'string', enum: role_options },
          allergies: { 
            type: 'array', 
            items: { type: 'string', enum: allergies_options } 
          },
          dietary_restrictions: { 
            type: 'array', 
            items: { type: 'string', enum: dietary_restrictions_options } 
          }
        },
        additionalProperties: false
      }
    }
  }, async (request, reply) => {
    const { phone, role, allergies, dietary_restrictions } = request.body;

    // Check if user exists
    const existingUser = await getItem(process.env.USERS_TABLE, { id: request.user.id });
    if (!existingUser) {
      return reply.status(404).send({ 
        error: 'User profile not found. Please complete onboarding first.',
        code: 'PROFILE_NOT_FOUND'
      });
    }

    // Validate updates
    if (phone !== undefined && phone !== null && !phoneRegex.test(phone)) {
      return reply.status(400).send({ 
        error: 'Invalid phone format',
        code: 'INVALID_PHONE'
      });
    }

    if (role && !role_options.includes(role)) {
      return reply.status(400).send({ 
        error: `Invalid role. Must be one of: ${role_options.join(', ')}`,
        code: 'INVALID_ROLE'
      });
    }

    if (allergies) {
      const invalid = allergies.filter(a => !allergies_options.includes(a));
      if (invalid.length > 0) {
        return reply.status(400).send({ 
          error: `Invalid allergies: ${invalid.join(', ')}`,
          code: 'INVALID_ALLERGIES'
        });
      }
    }

    if (dietary_restrictions) {
      const invalid = dietary_restrictions.filter(d => !dietary_restrictions_options.includes(d));
      if (invalid.length > 0) {
        return reply.status(400).send({ 
          error: `Invalid dietary restrictions: ${invalid.join(', ')}`,
          code: 'INVALID_DIETARY_RESTRICTIONS'
        });
      }
    }

    // Build update expression
    const updateParts = [];
    const expressionAttributeValues = {
      ':updatedAt': new Date().toISOString()
    };

    if (phone !== undefined) {
      updateParts.push('phone = :phone');
      expressionAttributeValues[':phone'] = phone;
    }
    if (role !== undefined) {
      updateParts.push('#role = :role');
      expressionAttributeValues[':role'] = role;
    }
    if (allergies !== undefined) {
      updateParts.push('allergies = :allergies');
      expressionAttributeValues[':allergies'] = allergies;
    }
    if (dietary_restrictions !== undefined) {
      updateParts.push('dietary_restrictions = :dietary_restrictions');
      expressionAttributeValues[':dietary_restrictions'] = dietary_restrictions;
    }

    if (updateParts.length === 0) {
      return reply.status(400).send({ 
        error: 'No valid fields provided for update',
        code: 'NO_UPDATE_FIELDS'
      });
    }

    updateParts.push('updatedAt = :updatedAt');
    const updateExpression = 'SET ' + updateParts.join(', ');

    const expressionAttributeNames = role !== undefined ? { '#role': 'role' } : null;

    try {
      const updatedUser = await updateItem(
        process.env.USERS_TABLE,
        { id: request.user.id },
        updateExpression,
        expressionAttributeValues,
        expressionAttributeNames
      );

      return {
        success: true,
        message: 'Profile updated successfully',
        user: updatedUser
      };
    } catch (err) {
      fastify.log.error({ err }, 'Failed to update profile');
      throw err;
    }
  });

  // Delete user profile and clear auth cookie
  fastify.delete('/', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    try {
      await deleteItem(process.env.USERS_TABLE, { id: request.user.id });
      
      // Clear authentication cookie
      clearAuthCookie(reply);
      
      return {
        success: true,
        message: 'Profile deleted successfully'
      };
    } catch (err) {
      fastify.log.error({ err }, 'Failed to delete profile');
      throw err;
    }
  });
}

module.exports = profileRoutes;