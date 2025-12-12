const { putItem } = require('../db/client');
const { 
  role_options, 
  allergies_options, 
  dietary_restrictions_options,
  phoneRegex 
} = require('../../config/index');

async function onboardingRoutes(fastify, options) {
  // Create user profile (onboarding)
  fastify.post('/create', {
    preHandler: [fastify.authenticate],
    schema: {
      body: {
        type: 'object',
        properties: {
          fullname: {type: 'string'},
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
        }
      }
    }
  }, async (request, reply) => {
    const { fullname, phone, role, allergies, dietary_restrictions } = request.body;

    // Validate phone if provided
    if (phone && !phoneRegex.test(phone)) {
      return reply.status(400).send({ 
        error: 'Invalid phone format. Use E.164 format (e.g., +14155552671)',
        code: 'INVALID_PHONE'
      });
    }

    // Require phone if configured
    if (process.env.REQUIRE_PHONE === 'true' && !phone) {
      return reply.status(400).send({ 
        error: 'Phone number is required',
        code: 'PHONE_REQUIRED'
      });
    }

    // Validate role
    if (role && !role_options.includes(role)) {
      return reply.status(400).send({ 
        error: `Invalid role. Must be one of: ${role_options.join(', ')}`,
        code: 'INVALID_ROLE'
      });
    }

    // Validate allergies
    if (allergies) {
      const invalidAllergies = allergies.filter(a => !allergies_options.includes(a));
      if (invalidAllergies.length > 0) {
        return reply.status(400).send({ 
          error: `Invalid allergies: ${invalidAllergies.join(', ')}`,
          code: 'INVALID_ALLERGIES'
        });
      }
    }

    // Validate dietary restrictions
    if (dietary_restrictions) {
      const invalid = dietary_restrictions.filter(d => !dietary_restrictions_options.includes(d));
      if (invalid.length > 0) {
        return reply.status(400).send({ 
          error: `Invalid dietary restrictions: ${invalid.join(', ')}`,
          code: 'INVALID_DIETARY_RESTRICTIONS'
        });
      }
    }

    // Create user record
    const userItem = {
      id: request.user.id,
      email: request.user.email,
      fullname: fullname || null,
      phone: phone || null,
      role: role || 'student',
      allergies: allergies || [],
      dietary_restrictions: dietary_restrictions || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await putItem(
        process.env.USERS_TABLE,
        userItem,
        'attribute_not_exists(id)' // Prevent duplicate creation
      );

      return reply.status(201).send({ 
        success: true, 
        message: 'User onboarded successfully',
        user: userItem
      });
    } catch (err) {
      if (err.code === 'ConditionalCheckFailedException') {
        return reply.status(409).send({ 
          error: 'User already exists. Use PATCH /profile to update.',
          code: 'USER_ALREADY_EXISTS'
        });
      }
      
      fastify.log.error({ err }, 'Failed to create user');
      throw err;
    }
  });

  // Get onboarding options (for frontend dropdowns)
  fastify.get('/options', async (request, reply) => {
    return {
      roles: role_options,
      allergies: allergies_options,
      dietary_restrictions: dietary_restrictions_options
    };
  });
}

module.exports = onboardingRoutes;