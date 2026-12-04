import { validateBody, validateQuery, validateParams } from '../validation';
import { registerSchema, loginSchema } from '../../validators';
import { Request, Response, NextFunction } from 'express';

describe('Validation Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;
  let statusCode: number;
  let responseData: any;

  beforeEach(() => {
    statusCode = 200;
    responseData = null;

    mockReq = {
      body: {},
      query: {},
      params: {},
    };

    mockRes = {
      status: jest.fn(function (code: number) {
        statusCode = code;
        return this;
      }),
      json: jest.fn(function (data: any) {
        responseData = data;
        return this;
      }),
    };

    mockNext = jest.fn();
  });

  describe('validateBody', () => {
    it('should pass valid data to next middleware', () => {
      mockReq.body = {
        email: 'test@example.com',
        password: 'SecurePass123!',
        firstName: 'John',
        lastName: 'Doe',
      };

      const middleware = validateBody(registerSchema);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should reject invalid email', () => {
      mockReq.body = {
        email: 'invalid-email',
        password: 'SecurePass123!',
        firstName: 'John',
        lastName: 'Doe',
      };

      const middleware = validateBody(registerSchema);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(statusCode).toBe(400);
      expect(responseData.error).toBe('Validation failed');
      expect(responseData.details.length).toBeGreaterThan(0);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject weak password', () => {
      mockReq.body = {
        email: 'test@example.com',
        password: 'weak',
        firstName: 'John',
        lastName: 'Doe',
      };

      const middleware = validateBody(registerSchema);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(statusCode).toBe(400);
      expect(responseData.details.some((d: any) => d.path === 'password')).toBe(true);
    });

    it('should allow optional fields', () => {
      mockReq.body = {
        email: 'test@example.com',
        password: 'SecurePass123!',
      };

      const middleware = validateBody(loginSchema);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });
  });

  describe('validateQuery', () => {
    it('should validate query parameters', () => {
      mockReq.query = {
        email: 'test@example.com',
        password: 'SecurePass123!',
      };

      const middleware = validateQuery(loginSchema);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });

    it('should reject invalid query parameters', () => {
      mockReq.query = {
        email: 'invalid',
        password: 'test',
      };

      const middleware = validateQuery(loginSchema);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(statusCode).toBe(400);
      expect(responseData.error).toBe('Query validation failed');
    });
  });

  describe('validateParams', () => {
    it('should validate URL parameters', () => {
      const paramSchema = registerSchema.pick({ email: true });
      mockReq.params = {
        email: 'test@example.com',
      };

      const middleware = validateParams(paramSchema);
      middleware(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
    });
  });
});
