const AWS = require('aws-sdk');

// Configure AWS
AWS.config.update({
  region: process.env.AWS_REGION,
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
});

const ddb = new AWS.DynamoDB.DocumentClient();

// Helper functions
async function getItem(tableName, key) {
  const params = {
    TableName: tableName,
    Key: key
  };
  const result = await ddb.get(params).promise();
  return result.Item;
}

async function putItem(tableName, item, conditionExpression = null) {
  const params = {
    TableName: tableName,
    Item: item
  };
  
  if (conditionExpression) {
    params.ConditionExpression = conditionExpression;
  }
  
  return ddb.put(params).promise();
}

async function updateItem(tableName, key, updateExpression, expressionAttributeValues, expressionAttributeNames = null) {
  const params = {
    TableName: tableName,
    Key: key,
    UpdateExpression: updateExpression,
    ExpressionAttributeValues: expressionAttributeValues,
    ReturnValues: 'ALL_NEW'
  };
  
  if (expressionAttributeNames) {
    params.ExpressionAttributeNames = expressionAttributeNames;
  }
  
  const result = await ddb.update(params).promise();
  return result.Attributes;
}

async function queryItems(tableName, keyConditionExpression, expressionAttributeValues, indexName = null) {
  const params = {
    TableName: tableName,
    KeyConditionExpression: keyConditionExpression,
    ExpressionAttributeValues: expressionAttributeValues
  };
  
  if (indexName) {
    params.IndexName = indexName;
  }
  
  const result = await ddb.query(params).promise();
  return result.Items;
}

async function scanItems(tableName, filterExpression = null, expressionAttributeValues = null) {
  const params = {
    TableName: tableName
  };
  
  if (filterExpression) {
    params.FilterExpression = filterExpression;
    params.ExpressionAttributeValues = expressionAttributeValues;
  }
  
  const result = await ddb.scan(params).promise();
  return result.Items;
}

async function deleteItem(tableName, key) {
  const params = {
    TableName: tableName,
    Key: key
  };
  return ddb.delete(params).promise();
}

module.exports = {
  ddb,
  getItem,
  putItem,
  updateItem,
  queryItems,
  scanItems,
  deleteItem
};