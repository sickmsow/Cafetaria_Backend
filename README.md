# Cafeteria Backend

The **Cafeteria Backend** is a cloud-native API built with **Node.js (Fastify)** and deployed on **AWS**. It powers the Cafeteria web application by handling authentication, user onboarding, and profile management, while securely storing user preferences such as dietary restrictions and allergies.

The backend follows a **serverless architecture**, leveraging managed AWS services for scalability, security, and low operational overhead.

---

## Features

- **User Authentication & Authorization**  
  Secure signup and login using **AWS Cognito**, with JWT-based access control.

- **User Onboarding**  
  Collects and stores user information (name, phone number, dietary restrictions, allergies).

- **Profile Management**  
  Fetching and updating user profile data via authenticated API endpoints.

- **JWT Token Verification**  
  Middleware validates Cognito-issued ID tokens for protected routes.

- **Cookie-based Authentication (Optional)**  
  Simplifies frontend token handling for web clients.

- **CORS Configuration**  
  Configured for seamless integration with React, Vite, or other frontend frameworks.

---

## Cloud Architecture & AWS Services Used

- **AWS Lambda**  
  Serverless compute for running backend API logic.

- **Amazon API Gateway**  
  Exposes RESTful endpoints and routes requests to Lambda functions.

- **AWS Cognito**  
  Handles user authentication, authorization, and user pool management.

- **Amazon DynamoDB**  
  NoSQL database for persistent storage of user profiles and preferences.

- **AWS IAM**  
  Fine-grained access control and permissions between AWS services.

- **Amazon CloudWatch**  
  Logging and monitoring for Lambda functions and API activity.

---

## Tech Stack

- **Node.js & Fastify** – high-performance backend framework  
- **AWS Lambda** – serverless execution environment  
- **Amazon API Gateway** – API management and routing  
- **AWS Cognito** – authentication and user management  
- **Amazon DynamoDB** – scalable NoSQL database  
- **AWS IAM** – secure service-to-service permissions  
- **JWT** – token-based authentication  
- **Fastify Cookie & CORS Plugins** – secure cookie handling and cross-origin support  



