import { validationResult } from 'express-validator';
import ApiError from '../utils/ApiError.js';

/**
 * Canonical express-validator pattern: run each validation chain as its own
 * middleware, then check results once at the end.
 */
export const validate = (validations) => {
    return [
        ...validations,
        (req, res, next) => {
            const errors = validationResult(req);
            if (errors.isEmpty()) {
                return next();
            }

            const extractedErrors = errors.array().map(err => ({ [err.path]: err.msg }));
            return next(new ApiError(400, 'Validation Error', true, JSON.stringify(extractedErrors)));
        }
    ];
};
