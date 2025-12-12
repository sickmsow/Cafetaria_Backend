module.exports = {
  role_options: ['student', 'staff', 'other'],
  
  allergies_options: [
    'peanuts',
    'tree_nuts',
    'milk',
    'eggs',
    'soy',
    'wheat',
    'fish',
    'shellfish',
    'sesame',
    'gluten',
    'corn',
    'mustard'
  ],
  
  dietary_restrictions_options: [
    'vegetarian',
    'vegan',
    'halal',
    'kosher',
    'pescatarian',
    'lactose_intolerant',
    'low_sodium',
    'low_sugar',
    'gluten_free',
    'nut_free'
  ],

  order_status_options: [
    'pending',
    'confirmed',
    'preparing',
    'ready',
    'completed',
    'cancelled'
  ],

  phoneRegex: /^\+?[1-9]\d{1,14}$/
};