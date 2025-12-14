// src/services/cognitoService.js

const {
  CognitoIdentityProviderClient,
  SignUpCommand,
  ConfirmSignUpCommand,
  AdminInitiateAuthCommand,
  GetUserCommand,
  GlobalSignOutCommand,
  InitiateAuthCommand
} = require("@aws-sdk/client-cognito-identity-provider");

const crypto = require("crypto");

const client = new CognitoIdentityProviderClient({
  region: process.env.AWS_REGION,
});

// 🔐 SecretHash calculator
function calculateSecretHash(clientId, clientSecret, username) {
  return crypto
    .createHmac("SHA256", clientSecret)
    .update(username + clientId)
    .digest("base64");
}

async function registerUser(email, password) {
  const secretHash = calculateSecretHash(
    process.env.COGNITO_CLIENT_ID,  // ✅ Changed from COGNITO_APP_CLIENT_ID
    process.env.COGNITO_CLIENT_SECRET,  // ✅ Changed from COGNITO_APP_CLIENT_SECRET
    email
  );

  const cmd = new SignUpCommand({
    ClientId: process.env.COGNITO_CLIENT_ID,  // ✅ Changed
    SecretHash: secretHash,
    Username: email,
    Password: password,
    UserAttributes: [{ Name: "email", Value: email }],
  });

  return await client.send(cmd);
}

async function verifyUser(email, code) {
  const secretHash = calculateSecretHash(
    process.env.COGNITO_CLIENT_ID,  // ✅ Changed
    process.env.COGNITO_CLIENT_SECRET,  // ✅ Changed
    email
  );

  const cmd = new ConfirmSignUpCommand({
    ClientId: process.env.COGNITO_CLIENT_ID,  // ✅ Changed
    SecretHash: secretHash,
    Username: email,
    ConfirmationCode: code,
  });

  return await client.send(cmd);
}

async function loginUser(email, password) {
  const secretHash = calculateSecretHash(
    process.env.COGNITO_CLIENT_ID,
    process.env.COGNITO_CLIENT_SECRET,
    email
  );

  const cmd = new InitiateAuthCommand({
    ClientId: process.env.COGNITO_CLIENT_ID,
    AuthFlow: "USER_PASSWORD_AUTH",
    AuthParameters: {
      USERNAME: email,
      PASSWORD: password,
      SECRET_HASH: secretHash,
    },
  });

  return await client.send(cmd);
}

// -------------------------------------------------------------
// ✅ GET USER INFO (requires AccessToken only)
// -------------------------------------------------------------
async function getUserInfo(accessToken) {
  const cmd = new GetUserCommand({
    AccessToken: accessToken,
  });

  return await client.send(cmd);
}

// -------------------------------------------------------------
// ✅ GLOBAL LOGOUT (invalidates all tokens)
// -------------------------------------------------------------
async function logoutUser(accessToken) {
  const cmd = new GlobalSignOutCommand({
    AccessToken: accessToken,
  });

  return await client.send(cmd);
}

async function refreshTokens(refreshToken) {
  const cmd = new InitiateAuthCommand({
    ClientId: process.env.COGNITO_CLIENT_ID,
    AuthFlow: "REFRESH_TOKEN_AUTH",
    AuthParameters: {
      REFRESH_TOKEN: refreshToken,
    },
  });

  const response = await client.send(cmd);
  return response.AuthenticationResult;
}


module.exports = {
  registerUser,
  verifyUser,
  loginUser,
  getUserInfo,
  logoutUser,
  refreshTokens,
};
