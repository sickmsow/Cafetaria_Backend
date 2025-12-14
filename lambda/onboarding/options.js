// lambda/onboarding/options.js
require('dotenv').config();
const { 
  role_options, 
  allergies_options, 
  dietary_restrictions_options 
} = require('../../config/index');

const corsHeaders = {
  'Access-Control-Allow-Origin': 'http://localhost:5173',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json'
};

// Public endpoint - no auth needed for options
exports.get = async (event) => {
  return {
    statusCode: 200,
    headers: corsHeaders,
    body: JSON.stringify({
      roles: role_options,
      allergies: allergies_options,
      dietary_restrictions: dietary_restrictions_options
    })
  };
};