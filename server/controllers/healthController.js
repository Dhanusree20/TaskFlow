import { getDatabaseStatus } from '../config/db.js';

export const getHealth = (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'TaskFlow API is running',
    database: getDatabaseStatus(),
  });
};
