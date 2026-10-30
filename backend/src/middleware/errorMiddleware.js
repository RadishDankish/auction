import ApiError from '../utils/ApiError.js';

const errorHandler = (err, req, res, next) => {
    let error = err;

    // Mongoose invalid ObjectId
    if (error.name === 'CastError') {
        return res.status(400).json({ success: false, message: `Invalid ${error.path}` });
    }

    // Mongoose validation error
    if (error.name === 'ValidationError') {
        const messages = Object.values(error.errors).map(e => e.message);
        return res.status(400).json({ success: false, message: messages.join(', ') });
    }

    // Mongo duplicate key
    if (error.code === 11000) {
        const field = Object.keys(error.keyValue || {})[0] || 'field';
        return res.status(409).json({ success: false, message: `${field} already exists` });
    }

    // Malformed JSON body
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({ success: false, message: 'Invalid JSON body' });
    }

    if (!(error instanceof ApiError)) {
        const statusCode = error.statusCode || 500;
        const message = statusCode === 500 ? 'Internal Server Error' : (error.message || 'Internal Server Error');
        error = new ApiError(statusCode, message, false, err.stack);
    }

    const response = {
        success: false,
        status: error.statusCode,
        message: error.message,
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
    };

    res.status(error.statusCode).json(response);
};

export { errorHandler };
