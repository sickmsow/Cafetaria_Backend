// config/index.js

const role_options = ['student', 'staff', 'faculty', 'admin'];

const allergies_options = [
  'peanuts',
  'tree_nuts',
  'milk',
  'eggs',
  'wheat',
  'soy',
  'fish',
  'shellfish',
  'sesame',
  'none'
];

const dietary_restrictions_options = [
  'vegetarian',
  'vegan',
  'halal',
  'kosher',
  'gluten_free',
  'dairy_free',
  'nut_free',
  'none'
];

// E.164 phone format: +[country code][number]
const phoneRegex = /^\+[1-9]\d{1,14}$/;

module.exports = {
  role_options,
  allergies_options,
  dietary_restrictions_options,
  phoneRegex
};