var AWS = require("aws-sdk");
AWS.config.update({ region: "us-east-1" });

var ddb = new AWS.DynamoDB({ apiVersion: "2012-08-10" });

var params = {
  TableName: "preferenceTable",
  AttributeDefinitions: [
    { AttributeName: "dishId", AttributeType: "S" },
    { AttributeName: "userId", AttributeType: "S" },
  ],
  KeySchema: [
    { AttributeName: "dishId", KeyType: "HASH" },
    { AttributeName: "userId", KeyType: "RANGE" },
  ],
  BillingMode: "PAY_PER_REQUEST",
  GlobalSecondaryIndexes: [
    {
      IndexName: "UserVotesIndex",
      KeySchema: [{ AttributeName: "userId", KeyType: "HASH" }],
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
