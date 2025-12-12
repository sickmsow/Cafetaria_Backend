# Cafeteria Backend

Cafeteria Backend is a RESTful API built with **Fastify** and **AWS Cognito** that powers the Cafeteria web app. It handles user authentication, onboarding, and profile management, while securely storing user preferences such as dietary restrictions and allergies. Data is persisted in **DynamoDB**, and **JWT tokens** are used for secure API requests.

## Features

- **User Authentication:** Secure login and signup via AWS Cognito  
- **Onboarding:** Collect user details (name, phone, dietary restrictions, allergies) and save to DynamoDB  
- **Profile Management:** Fetch and update user information  
- **JWT Token Verification:** Middleware to validate Cognito-issued ID tokens  
- **Cookie-based Authentication (Optional):** Simplifies frontend token handling  
- **CORS Configured:** Ready for integration with Vite, React, or other frontends  

## Tech Stack

- **Node.js & Fastify** – high-performance backend framework  
- **AWS Cognito** – authentication and user management  
- **DynamoDB** – NoSQL database for persistent user data  
- **JWT** – token-based authentication  
- **Fastify Cookie & CORS Plugins** – secure cookie and cross-origin support  


