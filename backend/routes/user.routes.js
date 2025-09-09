import express from 'express';
import { body } from 'express-validator';
import * as userController from '../controllers/user.controller.js';
import * as authMiddleware from '../middleware/auth.middleware.js';

const router = express.Router();
console.log("✅ user.routes.js loaded");


// Register endpoint
router.post('/register',
  body('email').isEmail().withMessage('Email must be valid'),
  body('password').isLength({ min: 3 }).withMessage('Password must be at least 3 characters'),
  userController.createUserController
);

// Login endpoint
router.post('/login',
  body('email').isEmail().withMessage('Email must be a valid email address'),
  body('password').isLength({ min: 3 }).withMessage('Password must be at least 3 characters long'),
  userController.loginController
);

router.get('/profile', // ✅ fixed path
  authMiddleware.authUser,
  userController.profileController
);

router.get('/logout',
  authMiddleware.authUser,
  userController.profileController
);

router.get('/all',
  authMiddleware.authUser,
  userController.getAllUsersController
);



export default router;
