const crypto = require("crypto");
const bcrypt = require("bcryptjs");

const PBKDF2_ITERATIONS = 1000;
const PBKDF2_KEYLEN = 64;
const PBKDF2_DIGEST = "sha512";
const BCRYPT_ROUNDS = 12;

// Legacy hash (dipakai oleh seed & data lama). Salt statis = ACCESS_TOKEN.
const encrypt = (password) => {
  const encrypted = crypto
    .pbkdf2Sync(
      password,
      process.env.ACCESS_TOKEN,
      PBKDF2_ITERATIONS,
      PBKDF2_KEYLEN,
      PBKDF2_DIGEST,
    )
    .toString("hex");
  return encrypted;
};

// Hash baru memakai bcrypt dengan salt acak per user.
const hashPassword = async (password) => {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
};

const isBcryptHash = (hash) => /^\$2[aby]\$\d{2}\$/.test(hash);

// Verifikasi kompatibel: mendukung hash bcrypt baru dan PBKDF2 legacy.
const verifyPassword = async (password, storedHash) => {
  if (typeof password !== "string" || typeof storedHash !== "string") {
    return false;
  }

  if (isBcryptHash(storedHash)) {
    return bcrypt.compare(password, storedHash);
  }

  try {
    const computed = Buffer.from(encrypt(password), "hex");
    const stored = Buffer.from(storedHash, "hex");
    if (computed.length !== stored.length) return false;
    return crypto.timingSafeEqual(computed, stored);
  } catch {
    return false;
  }
};

module.exports = { encrypt, hashPassword, verifyPassword };
