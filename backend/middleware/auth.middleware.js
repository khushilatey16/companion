import jwt from 'jsonwebtoken';
import redisClient from "../services/redis.service.js";

export const authUser = async (req, res, next) => {
    try {
        const token = req.cookies.token || req.headers.authorization?.split(' ')[1];

        if (!token) {
            return res.status(401).send({ error: 'Unauthorized User: Token missing' });
        }

        const isBlackListed = await redisClient.get(token);

        if (isBlackListed) {
            res.cookie('token', "");
            return res.status(401).send({ error: 'Unauthorized User: Token blacklisted' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();

    } catch (error) {
        console.log("Auth error:", error);

        if (error.name === 'TokenExpiredError') {
            return res.status(401).send({ error: 'Session expired. Please log in again.' });
        }

        return res.status(401).send({ error: 'Invalid token. Please authenticate.' });
    }
};
