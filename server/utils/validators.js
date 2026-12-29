import crypto from 'node:crypto';
import mongoose from 'mongoose';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_REGEX.test(email.trim());
}

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

export function isValidUuid(id) {
  return typeof id === 'string' && UUID_REGEX.test(id.trim());
}

export function createWorkspaceSlug(name = 'workspace') {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = crypto.randomBytes(4).toString('hex');
  return `${base || 'workspace'}-${suffix}`;
}

export function validateSignupInput({ name, email, password }) {
  const errors = [];

  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    errors.push('Name must be between 2 and 80 characters.');
  }
  if (!isValidEmail(email)) {
    errors.push('Please provide a valid email address.');
  }
  if (typeof password !== 'string' || password.length < 8) {
    errors.push('Password must be at least 8 characters long.');
  }
  if (typeof password === 'string' && password.length > 128) {
    errors.push('Password must be at most 128 characters long.');
  }

  return errors;
}

export function validateLoginInput({ email, password }) {
  const errors = [];

  if (!isValidEmail(email)) {
    errors.push('Please provide a valid email address.');
  }
  if (typeof password !== 'string' || password.length === 0) {
    errors.push('Password is required.');
  }

  return errors;
}
