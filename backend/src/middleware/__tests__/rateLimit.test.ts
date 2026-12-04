import { rateLimit } from '../rateLimit';
import { Request, Response } from 'express';

describe('Rate Limiting Middleware', () => {
  it('should allow requests within limit', () => {
    const middleware = rateLimit({ windowMs: 1000, maxRequests: 3 });
    const mockNext = jest.fn();

    const mockReq = { ip: '192.168.1.1' } as Partial<Request>;
    const mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      setHeader: jest.fn().mockReturnThis(),
    } as any;

    for (let i = 0; i < 3; i++) {
      mockNext.mockClear();
      middleware(mockReq as Request, mockRes as Response, mockNext);
      expect(mockNext).toHaveBeenCalled();
    }
  });

  it('should reject requests exceeding limit', () => {
    const middleware = rateLimit({ windowMs: 1000, maxRequests: 2 });
    const mockNext = jest.fn();

    const mockReq = { ip: '192.168.1.1' } as Partial<Request>;
    const mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      setHeader: jest.fn().mockReturnThis(),
    } as any;

    middleware(mockReq as Request, mockRes as Response, mockNext);
    middleware(mockReq as Request, mockRes as Response, mockNext);
    middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(429);
    expect(mockRes.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Too Many Requests' })
    );
  });

  it('should include custom message in response', () => {
    const customMessage = 'Custom rate limit message';
    const middleware = rateLimit({
      windowMs: 1000,
      maxRequests: 1,
      message: customMessage,
    });
    const mockNext = jest.fn();

    const mockReq = { ip: '192.168.1.1' } as Partial<Request>;
    const mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      setHeader: jest.fn().mockReturnThis(),
    } as any;

    middleware(mockReq as Request, mockRes as Response, mockNext);
    middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: customMessage })
    );
  });
});
