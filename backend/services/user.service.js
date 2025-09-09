import userModel from '../models/user.model.js';

// Create user in database
export const createUser = async ({ email, password }) => {
  if (!email || !password) {
    throw new Error('Email and password are required');
  }

  const hashedPassword = await userModel.hashPassword(password);

  const user = await userModel.create({
    email,
    password: hashedPassword
  });

  return user;
};

// Generate JWT token for user
export const generateJWT = (user) => {
  return user.generateJWT(); // instance method defined in user.model.js
};


export const getAllUsers = async ({ userId }) => {
  const users = await userModel.find({
    _id: { $ne: userId }
  });
  return users;
}