import { CandidateController } from '../candidate.controller';
import candidateService from '@services/candidate.service';
import prisma from '@config/prisma';

jest.mock('@services/candidate.service', () => ({
  __esModule: true,
  default: {
    getCandidateById: jest.fn(),
    updateCandidate: jest.fn(),
  },
}));

jest.mock('@config/prisma', () => ({
  __esModule: true,
  default: {
    candidate: {
      findUnique: jest.fn(),
    },
    user: {
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}));

describe('CandidateController profile synchronization', () => {
  let controller: CandidateController;
  let mockRes: any;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new CandidateController();
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
  });

  it('updateMyCandidateProfile updates Candidate and syncs firstName, lastName, phone to User', async () => {
    (candidateService.updateCandidate as jest.Mock).mockResolvedValueOnce({
      id: 'cand-1',
      firstName: 'Elena',
      lastName: 'Vance',
      email: 'elena@example.com',
      phone: '+1 555 0199',
    });
    (prisma.user.update as jest.Mock).mockResolvedValueOnce({
      id: 'user-1',
      firstName: 'Elena',
      lastName: 'Vance',
      phone: '+1 555 0199',
    });

    const req: any = {
      user: {
        id: 'user-1',
        email: 'elena@example.com',
        role: 'CANDIDATE',
        candidateId: 'cand-1',
      },
      body: {
        firstName: ' Elena ',
        lastName: ' Vance ',
        phone: '+1 555 0199',
      },
    };

    await controller.updateMyCandidateProfile(req, mockRes);

    expect(candidateService.updateCandidate).toHaveBeenCalledWith(
      'cand-1',
      expect.objectContaining({
        firstName: 'Elena',
        lastName: 'Vance',
        phone: '+1 555 0199',
      })
    );
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        firstName: 'Elena',
        lastName: 'Vance',
        phone: '+1 555 0199',
      },
    });
    expect(mockRes.status).toHaveBeenCalledWith(200);
  });

  it('updateCandidate syncs firstName and lastName to linked User account', async () => {
    (candidateService.updateCandidate as jest.Mock).mockResolvedValueOnce({
      id: 'cand-2',
      firstName: 'Marcus',
      lastName: 'Chen',
      email: 'marcus@example.com',
    });
    (prisma.user.updateMany as jest.Mock).mockResolvedValueOnce({ count: 1 });

    const req: any = {
      params: { id: 'cand-2' },
      user: {
        id: 'admin-1',
        email: 'admin@corp.com',
        role: 'ADMIN',
      },
      body: {
        firstName: 'Marcus',
        lastName: 'Chen',
      },
    };

    await controller.updateCandidate(req, mockRes);

    expect(candidateService.updateCandidate).toHaveBeenCalledWith('cand-2', {
      firstName: 'Marcus',
      lastName: 'Chen',
    });
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { candidateId: 'cand-2' },
      data: {
        firstName: 'Marcus',
        lastName: 'Chen',
      },
    });
    expect(mockRes.status).toHaveBeenCalledWith(200);
  });
});
