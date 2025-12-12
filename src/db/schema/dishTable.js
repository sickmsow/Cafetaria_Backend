var AWS = require("aws-sdk");
AWS.config.update({ region: "us-east-1" });

var ddb = new AWS.DynamoDB({ apiVersion: "2012-08-10" });

var params = {
  TableName: "dishTable",
  AttributeDefinitions: [
    { AttributeName: "id", AttributeType: "S" },
    { AttributeName: "category", AttributeType: "S" }, // for GSI
  ],
  KeySchema: [
    { AttributeName: "id", KeyType: "HASH" }, // Partition key
  ],
  BillingMode: "PAY_PER_REQUEST",
  GlobalSecondaryIndexes: [
    {
      IndexName: "CategoryIndex",
      KeySchema: [{ AttributeName: "category", KeyType: "HASH" }],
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
