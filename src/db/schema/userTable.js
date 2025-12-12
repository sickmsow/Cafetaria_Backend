var AWS = require("aws-sdk");
AWS.config.update({ region: "us-east-1" });

var ddb = new AWS.DynamoDB({ apiVersion: "2012-08-10" });

var params = {
  TableName: "Users",
  AttributeDefinitions: [
    { AttributeName: "id", AttributeType: "S" },    
    { AttributeName: "email", AttributeType: "S" }, 
    { AttributeName: "role", AttributeType: "S" },  
  ],
  KeySchema: [
    { AttributeName: "id", KeyType: "HASH" }, // Primary key for Users
  ],
  BillingMode: "PAY_PER_REQUEST", // On-demand
  GlobalSecondaryIndexes: [
    {
      IndexName: "EmailIndex",
      KeySchema: [{ AttributeName: "email", KeyType: "HASH" }],
      Projection: { ProjectionType: "ALL" },
    },
    {
      IndexName: "RoleIndex",
      KeySchema: [{ AttributeName: "role", KeyType: "HASH" }],
      Projection: { ProjectionType: "ALL" },
    },
  ],
  StreamSpecification: { StreamEnabled: false },
};

ddb.createTable(params, function (err, data) {
  if (err) {
    if (err.code === "ResourceInUseException") {
      console.log("Table already exists");
    } else {
      console.log("Error", err);
    }
  } else {
    console.log("Table Created:", data.TableDescription.TableName);
  }
});
