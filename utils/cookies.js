// utils/cookies.js

function buildCookie(name, value, options = {}) {
  const {
    httpOnly = true,
    secure = true,
    sameSite = 'None',
    path = '/',
    maxAge,
    domain
  } = options;

  // ✅ URL-encode the value
  const encodedValue = encodeURIComponent(value);
  let cookie = `${name}=${encodedValue}`;

  if (maxAge !== undefined) {
    cookie += `; Max-Age=${maxAge}`;
  }

  if (domain) {
    cookie += `; Domain=${domain}`;
  }

  if (path) {
    cookie += `; Path=${path}`;
  }

  if (secure) {
    cookie += '; Secure';
  }

  if (httpOnly) {
    cookie += '; HttpOnly';
  }

  if (sameSite) {
    cookie += `; SameSite=${sameSite}`;
  }

  return cookie;
}

module.exports = {
  buildCookie
};