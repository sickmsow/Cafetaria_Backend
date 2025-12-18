// PUT /user/profile
exports.put = async (event) => {
  try {
    const userId = event.requestContext.authorizer.userId;
    const body = JSON.parse(event.body || '{}');
    
    const { fullname, phone, role, allergies, dietary_restrictions } = body;

    // Get existing user
    const existingUser = await getItem(process.env.USERS_TABLE, { id: userId });

    if (!existingUser) {
      return {
        statusCode: 404,
        headers: corsHeaders,
        body: JSON.stringify({
          error: 'User not found. Please complete onboarding first.',
          needsOnboarding: true
        })
      };
    }

    // Update user record
    const updatedUser = {
      ...existingUser,
      fullname: fullname !== undefined ? fullname : existingUser.fullname,
      phone: phone !== undefined ? phone : existingUser.phone,
      role: role !== undefined ? role : existingUser.role,
      allergies: allergies !== undefined ? allergies : existingUser.allergies,
      dietary_restrictions: dietary_restrictions !== undefined ? dietary_restrictions : existingUser.dietary_restrictions,
      updatedAt: new Date().toISOString()
    };

    await putItem(process.env.USERS_TABLE, updatedUser);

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
    console.error('Update profile failed:', err);

    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Failed to update profile',
        details: err.message
      })
    };
  }
};